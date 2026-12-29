// M11: Waypoint.app's rules, kept free of AppKit so `make app-test` can check them: which deep links open which
// page, the call into the page after each activation, where the window may load from and navigate to, and which
// of the page's messages the app runs itself, hands on to Hammerspoon, or drops.

import Foundation

enum Link {
    /// What a deep link may open: the pages (frontend/src/pages.ts PAGES), and Settings and Sync over the last one.
    static let pages = ["map", "today", "workspaces", "inbox", "calendar", "prep", "notes", "models", "sync", "settings"]
    static let defaultRoot = "http://127.0.0.1:8787/"
    /// `defaults write com.timhsu.waypoint.app url http://localhost:5173/` points the window at Vite; nothing else.
    static let devRoot = "http://localhost:5173/"
    static let chrome = "com.google.Chrome"
    /// Hammerspoon (hammerspoon/waypoint/app.lua) listens for this distributed notification.
    static let notification = "com.timhsu.waypoint.shell"
    /// O14: what Now playing may ask Spotify for (hammerspoon/waypoint/spotify.lua).
    static let spotifyActions: Set<String> = ["toggle", "next", "prev", "open", "refresh"]
    /// O10: the footer timer may end at most this far ahead.
    static let timerMaxMs: Int64 = 86_400_000
    /// 0.18: how far the page's zoom goes, in percent (frontend/src/prefs.ts STEPS), and where the app keeps the last one.
    static let zoomRange = 50...200
    static let zoomKey = "pageZoom"

    /// The kept zoom as the web view takes it; 1 when there is none or it is out of range.
    static func pageZoom(saved: Int) -> Double { zoomRange.contains(saved) ? Double(saved) / 100 : 1 }

    /// The View menu's Zoom In (1), Zoom Out (-1) and Actual Size (0): the page owns the number.
    static func zoomScript(_ dir: Int) -> String { "window.waypointZoom && window.waypointZoom(\(dir.signum()))" }

    /// I1: before quitting, the page saves what waits for a timer (frontend/src/flush.ts); quit goes on when it
    /// answers or after this long, whichever comes first.
    static let flushWaitS: TimeInterval = 2
    static let flushScript = "if (window.waypointFlush) { await window.waypointFlush() }\nreturn true"

    /// Yes once: the quit is answered by the page's reply or by the wait running out, never by both.
    final class Once {
        private var taken = false
        func take() -> Bool {
            if taken { return false }
            taken = true
            return true
        }
    }

    /// K7: the close button minimizes the window to the Dock. A full-screen window leaves full screen first (hidden
    /// or minimized from full screen, it would leave its black Space behind) and goes back to it when restored.
    struct Closer {
        enum Step: Equatable { case leaveFullScreen, minimize }
        private var closing = false
        private var backToFullScreen = false
        /// Counts the window's returns from the Dock, so a minimize asked for before one no longer stands.
        private(set) var generation = 0

        mutating func close(fullScreen: Bool) -> Step {
            guard fullScreen else { return .minimize }
            closing = true
            backToFullScreen = true
            return .leaveFullScreen
        }

        /// Full screen ended: true when a close waits to minimize the window.
        mutating func leftFullScreen() -> Bool {
            defer { closing = false }
            return closing
        }

        /// The window came back from the Dock: true when it was closed from full screen.
        mutating func restored() -> Bool {
            generation += 1
            defer { backToFullScreen = false }
            return backToFullScreen
        }

        /// A minimize asked for (at `asked`) after leaving full screen still stands: the window isn't in the
        /// Dock yet and hasn't come back from it since. Leaving full screen, the Space change is still settling,
        /// and a miniaturize sent then is sometimes dropped (seen in the M14 live check).
        func stillMinimize(asked: Int, isMiniaturized: Bool) -> Bool {
            asked == generation && !isMiniaturized
        }

        /// Full screen would not end: the close is dropped and the window stays as it is.
        mutating func cancel() {
            closing = false
            backToFullScreen = false
        }
    }

    /// O1: the page pauses the Google sync while the window is minimized (frontend/src/syncPause.ts). The
    /// backend's pause runs out after 900 s unless renewed, so the app says so again this often.
    static let pauseRenewS: TimeInterval = 300

    /// Tim, 2026-12-12: the app stays running in the menu bar. A quit request (Cmd-Q, the Dock's Quit) only closes
    /// the window; it really quits for a logout, restart or shutdown, so it never holds those up. Force Quit and the
    /// installer's kill end it as always. `reason` is the quit Apple event's kAEQuitReason, nil when it has none.
    static let systemQuitReasons: Set<String> = ["logo", "rlgo", "rest", "shut", "rrst", "rsdn"]

    static func quitAllowed(reason: UInt32?) -> Bool {
        guard let reason else { return false }
        return systemQuitReasons.contains(fourCC(reason))
    }

    static func fourCC(_ code: UInt32) -> String {
        String(bytes: [24, 16, 8, 0].map { UInt8((code >> $0) & 0xff) }, encoding: .macOSRoman) ?? ""
    }

    /// The menu bar item's page rows, in this order; each opens the window on that page.
    static let menuPages: [(title: String, page: String)] = [
        ("Today", "today"), ("Map", "map"), ("Workspaces", "workspaces"), ("Inbox", "inbox"),
        ("Calendar", "calendar"), ("Prep", "prep"), ("Notes", "notes"),
    ]

    /// K7: after full screen ends for a close, when to (try to) minimize.
    static let minimizeTriesS: [TimeInterval] = [0.3, 1.0, 2.0]
    /// K7: back from the Dock, how long after its animation to go full screen again.
    static let fullScreenDelayS: TimeInterval = 0.4

    static func minimizedScript(_ yes: Bool) -> String {
        "window.waypointMinimized && window.waypointMinimized(\(yes))"
    }

    /// What a `waypoint://open?page=&id=` link asks for. No page: just show the app.
    struct Target: Equatable {
        var page: String?
        var id: String?
    }

    /// The link's page and id: an unknown page becomes the Map, and an id that isn't 1-100 of A-Z a-z 0-9 . _ -
    /// is dropped (the page checks it again for its own kind). Nil for anything but waypoint://open.
    static func target(_ url: URL) -> Target? {
        guard url.scheme == "waypoint", url.host == "open",
              let parts = URLComponents(url: url, resolvingAgainstBaseURL: false)
        else { return nil }
        let items = parts.queryItems ?? []
        guard let page = items.first(where: { $0.name == "page" })?.value else { return Target(page: nil, id: nil) }
        guard pages.contains(page) else { return Target(page: "map", id: nil) }
        let id = items.first(where: { $0.name == "id" })?.value
        return Target(page: page, id: id.flatMap { validID($0) ? $0 : nil })
    }

    static func validID(_ s: String) -> Bool {
        (1...100).contains(s.count) && s.allSatisfy { $0.isASCII && ($0.isLetter || $0.isNumber || "._-".contains($0)) }
    }

    /// The page's `waypointShown`, with the link's page and id as JSON (built by JSONSerialization, never by hand).
    static func shownScript(_ target: Target?) -> String {
        let call = "window.waypointShown && window.waypointShown("
        guard let target, let page = target.page else { return call + ")" }
        var fields = ["page": page]
        if let id = target.id { fields["id"] = id }
        guard let data = try? JSONSerialization.data(withJSONObject: fields, options: [.sortedKeys]) else {
            return call + ")"
        }
        return call + String(decoding: data, as: UTF8.self) + ")"
    }

    /// The window's page: the backend, or Vite in dev, in app mode.
    static func base(override: String?) -> URL {
        URL(string: (override == devRoot ? devRoot : defaultRoot) + "?shell=app")!
    }

    /// Only the app's own origin (and the blank fallback) load in the window.
    static func allowed(_ url: URL, base: URL) -> Bool {
        if url.absoluteString == "about:blank" { return true }
        return url.scheme == base.scheme && url.host == base.host && url.port == base.port
    }

    /// Links that may leave for the default browser or mail app.
    static func external(_ url: URL) -> Bool {
        ["http", "https", "mailto"].contains(url.scheme?.lowercased() ?? "")
    }

    /// A failed load (show the fallback), not one the app cancelled itself (a link sent to the browser).
    static func isLoadFailure(domain: String, code: Int) -> Bool {
        if domain == NSURLErrorDomain && code == NSURLErrorCancelled { return false }
        if domain == "WebKitErrorDomain" && code == 102 { return false } // frame load interrupted by policy change
        return true
    }

    enum PageMessage: Equatable {
        case ready
        case ignore
        case copy(String)
        case openURL(URL)
        case activate(String)
        /// The whole page's zoom, in percent.
        case zoom(Int)
        /// For Hammerspoon: a JSON object holding only the checked fields.
        case relay(String)
    }

    /// The page's messages (frontend/src/shell.ts). Window actions go to Hammerspoon with their checked fields only;
    /// `hide` means nothing in a normal window; anything else is dropped.
    static func classify(_ body: Any, nowMs: Int64 = Int64(Date().timeIntervalSince1970 * 1000)) -> PageMessage {
        guard let m = body as? [String: Any], let type = m["type"] as? String else { return .ignore }
        switch type {
        case "ready":
            return .ready
        case "copy":
            guard let text = m["text"] as? String, text.count <= 100_000 else { return .ignore }
            return .copy(text)
        case "open_url":
            guard let s = m["url"] as? String, let url = URL(string: s), external(url) else { return .ignore }
            return .openURL(url)
        case "activate":
            return (m["bundle_id"] as? String) == chrome ? .activate(chrome) : .ignore
        case "zoom":
            guard let percent = whole(m["percent"]), zoomRange.contains(percent) else { return .ignore }
            return .zoom(percent)
        case "focus":
            guard let wid = whole(m["wid"]) else { return .ignore }
            var fields: [String: Any] = ["type": "focus", "wid": wid]
            if let space = whole(m["space"]) { fields["space"] = space }
            return relay(fields)
        case "store", "close", "quit":
            guard let wid = whole(m["wid"]) else { return .ignore }
            return relay(["type": type, "wid": wid])
        case "reopen":
            var fields: [String: Any] = ["type": "reopen"]
            if let bundle = m["bundle_id"] as? String { fields["bundle_id"] = bundle }
            if let pointer = m["pointer"] as? String { fields["pointer"] = pointer }
            return relay(fields)
        case "sweep":
            return relay(["type": "sweep"])
        case "spotify":
            // O14: Now playing's buttons.
            guard let action = m["action"] as? String, spotifyActions.contains(action) else { return .ignore }
            return relay(["type": "spotify", "action": action])
        case "timer":
            // O10: when the footer timer ends (Hammerspoon notifies then), or a cancel for no end.
            if m["ends_ms"] == nil || m["ends_ms"] is NSNull { return relay(["type": "timer"]) }
            guard let end = whole(m["ends_ms"]), Int64(end) > nowMs, Int64(end) <= nowMs + timerMaxMs else { return .ignore }
            return relay(["type": "timer", "ends_ms": end])
        default:
            return .ignore
        }
    }

    /// A whole number from the page (JavaScript numbers arrive as NSNumber); never a bool or a fraction.
    static func whole(_ value: Any?) -> Int? {
        guard let n = value as? NSNumber, CFGetTypeID(n) != CFBooleanGetTypeID() else { return nil }
        let d = n.doubleValue
        guard d == d.rounded(), abs(d) < 1e15 else { return nil }
        return n.intValue
    }

    private static func relay(_ fields: [String: Any]) -> PageMessage {
        guard let data = try? JSONSerialization.data(withJSONObject: fields, options: [.sortedKeys]) else { return .ignore }
        return .relay(String(decoding: data, as: UTF8.self))
    }
}
