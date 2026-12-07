// M11 (K7 phase 2, window part): Waypoint.app, a normal Mac window over the same React UI the backend serves at
// 127.0.0.1:8787 (`?shell=app`, every page). Dock icon, Cmd-Tab, resize and minimize; the frame is remembered.
// Close (red button, Cmd-W) minimizes it to the Dock (K7) and Cmd-Q quits; neither touches the backend
// (LaunchAgent) or the hotkey and switcher popup (Hammerspoon). The popup opens it with
// `waypoint://open?page=&id=`; macOS hands a link to the running copy. Window actions from the page (jump, store,
// close, quit, reopen, sweep) go to Hammerspoon as a distributed notification; Hammerspoon acts only on windows
// the backend lists. Nothing here is logged.

import AppKit
import WebKit

@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate,
    WKScriptMessageHandler
{
    private var window: NSWindow!
    private var web: WKWebView!
    private let base = Link.base(override: UserDefaults.standard.string(forKey: "url"))
    /// The page said `ready` since its last load: `waypointShown` exists.
    private var ready = false
    /// The UI didn't load (backend down): the fallback page shows and the UI is tried again.
    private var failed = false
    private var retry: Timer?
    /// A deep link waiting for the page; delivered with the next `waypointShown`.
    private var pending: Link.Target?
    /// K7: a close from full screen, waiting for full screen to end, and its way back.
    private var closer = Link.Closer()
    /// O1: while minimized, renews the page's pause of the Google sync.
    private var pauseRenew: Timer?

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.mainMenu = makeMenu()

        let config = WKWebViewConfiguration()
        config.userContentController.add(self, name: "waypoint")
        web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.setValue(false, forKey: "drawsBackground") // the dark window shows until the page paints: no white flash

        window = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 1280, height: 860),
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered, defer: false)
        window.title = "Waypoint"
        window.appearance = NSAppearance(named: .darkAqua)
        window.backgroundColor = NSColor(srgbRed: 10 / 255, green: 10 / 255, blue: 10 / 255, alpha: 1)
        window.minSize = NSSize(width: 900, height: 600)
        window.tabbingMode = .disallowed
        window.isReleasedWhenClosed = false
        window.contentView = web
        window.delegate = self
        window.center()
        window.setFrameAutosaveName("Waypoint") // restores the last size and place, and saves each change

        web.load(URLRequest(url: base))
        show()
    }

    // MARK: Opening and closing

    /// `waypoint://open?page=&id=`, at launch or while running: show the window on that page.
    func application(_ application: NSApplication, open urls: [URL]) {
        guard let target = urls.lazy.compactMap(Link.target).first else { return }
        pending = target
        // A link that launches the app can arrive before applicationDidFinishLaunching: the window doesn't exist
        // yet, and the link waits for the page's ready.
        guard window != nil else { return }
        show()
        if window.isKeyWindow { deliver() }
    }

    /// The Dock icon (or `open -a Waypoint`) brings a hidden or minimized window back.
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        show()
        return true
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { false }

    /// I1: Cmd-Q lets the page save a note typed a moment ago (it saves 1 s after typing), waiting at most 2 s.
    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        guard ready, let web else { return .terminateNow }
        if window.isMiniaturized { tellMinimized(false) } // the sync goes on without the app
        let once = Link.Once()
        let quit = { if once.take() { NSApp.reply(toApplicationShouldTerminate: true) } }
        web.callAsyncJavaScript(Link.flushScript, arguments: [:], in: nil, in: .page) { _ in quit() }
        DispatchQueue.main.asyncAfter(deadline: .now() + Link.flushWaitS) { quit() }
        return .terminateLater
    }

    /// K7: close minimizes to the Dock, the page loaded and warm for the next open. From full screen it leaves
    /// full screen first, so no black Space stays behind, and goes back to full screen when it comes back.
    func windowShouldClose(_ sender: NSWindow) -> Bool {
        switch closer.close(fullScreen: sender.styleMask.contains(.fullScreen)) {
        case .leaveFullScreen: sender.toggleFullScreen(nil)
        case .minimize: sender.miniaturize(nil)
        }
        return false
    }

    func windowDidExitFullScreen(_ notification: Notification) {
        guard closer.leftFullScreen() else { return }
        let asked = closer.generation
        for delay in Link.minimizeTriesS {
            DispatchQueue.main.asyncAfter(deadline: .now() + delay) { [weak self] in
                guard let self, self.closer.stillMinimize(asked: asked, isMiniaturized: self.window.isMiniaturized)
                else { return }
                self.window.miniaturize(nil)
            }
        }
    }

    func windowDidFailToExitFullScreen(_ window: NSWindow) {
        closer.cancel()
    }

    /// O1: the Google sync pauses while the window is in the Dock, renewed until it comes back.
    func windowDidMiniaturize(_ notification: Notification) {
        tellMinimized(true)
        pauseRenew?.invalidate()
        pauseRenew = Timer.scheduledTimer(withTimeInterval: Link.pauseRenewS, repeats: true) { [weak self] _ in
            MainActor.assumeIsolated { self?.tellMinimized(true) }
        }
    }

    func windowDidDeminiaturize(_ notification: Notification) {
        pauseRenew?.invalidate()
        pauseRenew = nil
        tellMinimized(false)
        // After the Dock's animation has settled; going full screen inside it is dropped or undone.
        if closer.restored() {
            DispatchQueue.main.asyncAfter(deadline: .now() + Link.fullScreenDelayS) { [weak self] in
                guard let self, !self.window.isMiniaturized, !self.window.styleMask.contains(.fullScreen) else { return }
                self.window.toggleFullScreen(nil)
            }
        }
    }

    /// Each activation reloads the page's data (and lands the day's first one on Today), or retries a failed load.
    func windowDidBecomeKey(_ notification: Notification) {
        if failed { load() } else { deliver() }
    }

    private func show() {
        if window.isMiniaturized { window.deminiaturize(nil) }
        window.makeKeyAndOrderFront(nil)
        NSApp.activate()
    }

    /// A page still loading hears it on its ready instead.
    private func tellMinimized(_ yes: Bool) {
        guard ready else { return }
        web.evaluateJavaScript(Link.minimizedScript(yes), completionHandler: nil)
    }

    private func deliver() {
        guard ready else { return }
        let script = Link.shownScript(pending)
        pending = nil
        web.evaluateJavaScript(script, completionHandler: nil)
    }

    // MARK: Loading

    private func load() {
        web.load(URLRequest(url: base))
    }

    @objc private func reloadPage(_ sender: Any?) {
        load()
    }

    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        ready = false
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        loadFailed(error)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        loadFailed(error)
    }

    private func loadFailed(_ error: Error) {
        let e = error as NSError
        guard Link.isLoadFailure(domain: e.domain, code: e.code), !failed else { return }
        failed = true
        web.loadHTMLString(Self.fallback, baseURL: nil)
        // Tried again every 15 s and on each activation until the page says ready.
        retry = Timer.scheduledTimer(withTimeInterval: 15, repeats: true) { [weak self] _ in
            MainActor.assumeIsolated { self?.load() }
        }
    }

    private static let fallback = """
        <!doctype html><meta charset="utf-8">
        <body style="margin:0;height:100vh;box-sizing:border-box;display:flex;align-items:center;justify-content:center;
        background:#0a0a0a;color:#d6d3cd;font:15px/1.6 -apple-system,sans-serif;text-align:center">
        <div><div style="font:12px ui-monospace,monospace;letter-spacing:.18em;color:#ff5370">BACKEND DOWN</div>
        The Waypoint backend isn't running, so http://127.0.0.1:8787 didn't load.<br>
        To see why: <code>launchctl print gui/$(id -u)/com.timhsu.waypoint</code><br>
        To start it: <code>make install-agent</code> in the repo. This window reloads by itself once it answers.</div>
        </body>
        """

    // MARK: Navigation

    func webView(
        _ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
        decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void
    ) {
        guard let url = action.request.url else { return decisionHandler(.cancel) }
        if Link.allowed(url, base: base) { return decisionHandler(.allow) }
        if action.navigationType == .linkActivated, Link.external(url) { NSWorkspace.shared.open(url) }
        decisionHandler(.cancel)
    }

    /// target=_blank and window.open: web and mail links go to the default app; the window never opens another.
    func webView(
        _ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
        for action: WKNavigationAction, windowFeatures: WKWindowFeatures
    ) -> WKWebView? {
        if let url = action.request.url, Link.external(url) { NSWorkspace.shared.open(url) }
        return nil
    }

    // MARK: Messages from the page

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        switch Link.classify(message.body) {
        case .ready:
            ready = true
            failed = false
            retry?.invalidate()
            retry = nil
            if window.isMiniaturized { tellMinimized(true) } // reloaded while in the Dock
            deliver()
        case .ignore:
            break
        case .copy(let text):
            NSPasteboard.general.clearContents()
            NSPasteboard.general.setString(text, forType: .string)
        case .openURL(let url):
            NSWorkspace.shared.open(url)
        case .activate(let bundle):
            // After a hand-off to Chrome (Original, Google Calendar): Chrome moves macOS to that tab's window.
            NSRunningApplication.runningApplications(withBundleIdentifier: bundle).first?.activate()
        case .relay(let json):
            DistributedNotificationCenter.default().postNotificationName(
                NSNotification.Name(Link.notification), object: json, userInfo: nil, deliverImmediately: true)
        }
    }

    // MARK: Menus (WKWebView needs the Edit items for Cmd-C, Cmd-V and the rest)

    private func makeMenu() -> NSMenu {
        let bar = NSMenu()
        func menu(_ title: String, _ items: [NSMenuItem]) -> NSMenu {
            let m = NSMenu(title: title)
            items.forEach(m.addItem)
            let holder = NSMenuItem()
            holder.submenu = m
            bar.addItem(holder)
            return m
        }
        func item(_ title: String, _ action: Selector?, _ key: String, _ mods: NSEvent.ModifierFlags = .command)
            -> NSMenuItem
        {
            let i = NSMenuItem(title: title, action: action, keyEquivalent: key)
            i.keyEquivalentModifierMask = mods
            return i
        }
        _ = menu(
            "Waypoint",
            [
                item("About Waypoint", #selector(NSApplication.orderFrontStandardAboutPanel(_:)), ""),
                .separator(),
                item("Hide Waypoint", #selector(NSApplication.hide(_:)), "h"),
                item("Hide Others", #selector(NSApplication.hideOtherApplications(_:)), "h", [.command, .option]),
                item("Show All", #selector(NSApplication.unhideAllApplications(_:)), ""),
                .separator(),
                item("Quit Waypoint", #selector(NSApplication.terminate(_:)), "q"),
            ])
        _ = menu(
            "Edit",
            [
                item("Undo", Selector(("undo:")), "z"),
                item("Redo", Selector(("redo:")), "z", [.command, .shift]),
                .separator(),
                item("Cut", #selector(NSText.cut(_:)), "x"),
                item("Copy", #selector(NSText.copy(_:)), "c"),
                item("Paste", #selector(NSText.paste(_:)), "v"),
                item("Select All", #selector(NSText.selectAll(_:)), "a"),
            ])
        let view = item("Reload", #selector(reloadPage(_:)), "r")
        view.target = self
        _ = menu("View", [view])
        NSApp.windowsMenu = menu(
            "Window",
            [
                item("Minimize", #selector(NSWindow.performMiniaturize(_:)), "m"),
                item("Zoom", #selector(NSWindow.performZoom(_:)), ""),
                .separator(),
                item("Close", #selector(NSWindow.performClose(_:)), "w"),
            ])
        return bar
    }
}

// Top-level code runs on the main thread; the app's delegate lives for as long as run() does.
MainActor.assumeIsolated {
    let app = NSApplication.shared
    let delegate = AppDelegate()
    app.delegate = delegate
    app.run()
}
