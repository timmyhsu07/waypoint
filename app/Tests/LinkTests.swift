// M11: checks for Waypoint.app's rules (app/Sources/Link.swift). SwiftPM can't link with the command line tools
// on this Mac, so `make app-test` builds this file and Link.swift with swiftc and runs them: it prints the count
// and exits 1 on any failure.

import Foundation

@main
struct LinkTests {
    static func main() {
        var passed = 0
        var failed: [String] = []
        func check(_ ok: Bool, _ name: String) {
            if ok { passed += 1 } else { failed.append(name) }
        }
        func url(_ s: String) -> URL { URL(string: s)! }
        typealias T = Link.Target

        // Deep links: only waypoint://open, only known pages, ids checked.
        check(Link.target(url("waypoint://open?page=inbox&id=18c2f")) == T(page: "inbox", id: "18c2f"), "inbox link")
        check(Link.target(url("waypoint://open")) == T(page: nil, id: nil), "bare link shows the app")
        check(Link.target(url("waypoint://open?id=7")) == T(page: nil, id: nil), "an id without a page is dropped")
        check(Link.target(url("waypoint://open?page=nope&id=7")) == T(page: "map", id: nil), "unknown page opens Map")
        check(Link.target(url("waypoint://open?page=inbox&id=a%22b")) == T(page: "inbox", id: nil), "bad id dropped")
        check(Link.target(url("waypoint://open?page=prep&id=two-sum")) == T(page: "prep", id: "two-sum"), "prep slug")
        check(Link.target(url("waypoint://open?page=notes")) == T(page: "notes", id: nil), "notes link")
        check(Link.target(url("waypoint://open?page=settings")) == T(page: "settings", id: nil), "settings link")
        check(Link.target(url("waypoint://open?page=sync")) == T(page: "sync", id: nil), "sync link")
        check(Link.target(url("waypoint://open?page=inbox&id=\(String(repeating: "a", count: 101))"))?.id == nil, "long id")
        check(Link.target(url("waypoint://open?page=inbox&id=%C3%A9")) == T(page: "inbox", id: nil), "non-ASCII id")
        check(Link.target(url("https://open?page=inbox")) == nil, "other scheme")
        check(Link.target(url("waypoint://other?page=inbox")) == nil, "other host")

        // The call into the page after each activation.
        check(Link.shownScript(nil) == "window.waypointShown && window.waypointShown()", "plain show")
        check(Link.shownScript(T(page: nil, id: nil)) == "window.waypointShown && window.waypointShown()", "bare link")
        check(
            Link.shownScript(T(page: "inbox", id: "x")) == #"window.waypointShown && window.waypointShown({"id":"x","page":"inbox"})"#,
            "link with id")
        check(
            Link.shownScript(T(page: "today", id: nil)) == #"window.waypointShown && window.waypointShown({"page":"today"})"#,
            "link without id")

        // Where the window loads from.
        check(Link.base(override: nil).absoluteString == "http://127.0.0.1:8787/?shell=app", "default base")
        check(Link.base(override: "http://localhost:5173/").absoluteString == "http://localhost:5173/?shell=app", "dev")
        check(Link.base(override: "http://evil.com/").absoluteString == "http://127.0.0.1:8787/?shell=app", "only dev")

        // Navigation: the app's own origin stays; links leave only as http, https or mailto.
        let base = Link.base(override: nil)
        check(Link.allowed(url("http://127.0.0.1:8787/api/x?y=1"), base: base), "same origin")
        check(Link.allowed(url("about:blank"), base: base), "about:blank")
        check(!Link.allowed(url("http://127.0.0.1:8788/"), base: base), "other port")
        check(!Link.allowed(url("http://localhost:8787/"), base: base), "other host")
        check(!Link.allowed(url("https://127.0.0.1:8787/"), base: base), "other scheme")
        check(Link.external(url("https://mail.google.com/")) && Link.external(url("http://a.b/")), "web links")
        check(Link.external(url("mailto:a@b.c")), "mailto")
        check(!Link.external(url("file:///etc/hosts")), "file")
        check(!Link.external(url("javascript:alert(1)")), "javascript")
        check(!Link.external(url("waypoint://open")), "waypoint")

        // A load that failed, not one the app cancelled itself.
        check(Link.isLoadFailure(domain: NSURLErrorDomain, code: NSURLErrorCannotConnectToHost), "refused")
        check(!Link.isLoadFailure(domain: NSURLErrorDomain, code: NSURLErrorCancelled), "cancelled")
        check(!Link.isLoadFailure(domain: "WebKitErrorDomain", code: 102), "cancelled by policy")

        // Messages from the page.
        typealias M = Link.PageMessage
        check(Link.classify(["type": "ready"]) == M.ready, "ready")
        check(Link.classify(["type": "hide"]) == M.ignore, "hide does nothing in the app")
        check(Link.classify(["type": "copy", "text": "hi"]) == M.copy("hi"), "copy")
        check(Link.classify(["type": "copy"]) == M.ignore, "copy without text")
        check(Link.classify(["type": "open_url", "url": "https://a.b/"]) == M.openURL(url("https://a.b/")), "open_url")
        check(Link.classify(["type": "open_url", "url": "javascript:x"]) == M.ignore, "open_url refuses others")
        check(Link.classify(["type": "activate", "bundle_id": "com.google.Chrome"]) == M.activate("com.google.Chrome"), "Chrome")
        check(Link.classify(["type": "activate", "bundle_id": "com.apple.Terminal"]) == M.ignore, "only Chrome")
        check(Link.classify(["type": "focus", "wid": 7, "space": 3]) == M.relay(#"{"space":3,"type":"focus","wid":7}"#), "focus")
        check(Link.classify(["type": "focus", "wid": 7, "space": NSNull()]) == M.relay(#"{"type":"focus","wid":7}"#), "no space")
        check(Link.classify(["type": "close", "wid": 9]) == M.relay(#"{"type":"close","wid":9}"#), "close")
        check(Link.classify(["type": "store", "wid": 9, "extra": "x"]) == M.relay(#"{"type":"store","wid":9}"#), "store, fields kept")
        check(Link.classify(["type": "close"]) == M.ignore, "close without wid")
        check(Link.classify(["type": "close", "wid": "9"]) == M.ignore, "wid must be a number")
        check(Link.classify(["type": "close", "wid": true]) == M.ignore, "wid must not be a bool")
        check(Link.classify(["type": "close", "wid": 9.5]) == M.ignore, "wid must be whole")
        // N6: quit relays a whole wid only; Hammerspoon decides whether that window's app may quit.
        check(Link.classify(["type": "quit", "wid": 7, "bundle_id": "x"]) == M.relay(#"{"type":"quit","wid":7}"#), "quit")
        check(Link.classify(["type": "quit"]) == M.ignore, "quit without wid")
        check(Link.classify(["type": "quit", "wid": 7.5]) == M.ignore, "quit wid must be whole")
        check(
            Link.classify(["type": "reopen", "bundle_id": "com.apple.TextEdit", "pointer": "file:///tmp/a.txt", "x": 1])
                == M.relay(#"{"bundle_id":"com.apple.TextEdit","pointer":"file:\/\/\/tmp\/a.txt","type":"reopen"}"#),
            "reopen keeps bundle and pointer only")
        check(Link.classify(["type": "reopen", "bundle_id": NSNull(), "pointer": NSNull()]) == M.relay(#"{"type":"reopen"}"#), "reopen nulls")
        check(Link.classify(["type": "sweep"]) == M.relay(#"{"type":"sweep"}"#), "sweep")
        // O14: Spotify controls, only the five actions, nothing else kept.
        for a in ["toggle", "next", "prev", "open", "refresh"] {
            check(
                Link.classify(["type": "spotify", "action": a, "x": 1]) == M.relay(#"{"action":"\#(a)","type":"spotify"}"#),
                "spotify \(a)")
        }
        // 0.18: the page's zoom.
        for z in [50, 67, 100, 200] {
            check(Link.classify(["type": "zoom", "percent": z]) == M.zoom(z), "zoom \(z)")
        }
        for bad in [49, 201, 0, -100, 99.5, true, "90"] as [Any] {
            check(Link.classify(["type": "zoom", "percent": bad]) == M.ignore, "zoom refuses \(bad)")
        }
        check(Link.classify(["type": "zoom"]) == M.ignore, "zoom without a percent")
        check(Link.pageZoom(saved: 80) == 0.8 && Link.pageZoom(saved: 0) == 1 && Link.pageZoom(saved: 900) == 1, "kept zoom")
        check(Link.zoomScript(-1) == "window.waypointZoom && window.waypointZoom(-1)", "the menu's zoom script")
        check(Link.classify(["type": "spotify", "action": "rm"]) == M.ignore, "spotify refuses other actions")
        check(Link.classify(["type": "spotify"]) == M.ignore, "spotify without an action")
        // O10: the footer timer's end, within the next 24 hours, or a cancel.
        let now: Int64 = 1_796_000_000_000
        func timer(_ v: Any?) -> M {
            var m: [String: Any] = ["type": "timer", "x": 1]
            if let v { m["ends_ms"] = v }
            return Link.classify(m, nowMs: now)
        }
        check(timer(NSNumber(value: now + 1_500_000)) == M.relay(#"{"ends_ms":\#(now + 1_500_000),"type":"timer"}"#), "timer end")
        check(timer(NSNull()) == M.relay(#"{"type":"timer"}"#), "timer cancel")
        check(timer(nil) == M.relay(#"{"type":"timer"}"#), "timer without an end cancels")
        check(timer(NSNumber(value: Double(now) + 0.5)) == M.ignore, "timer end must be whole")
        check(timer(NSNumber(value: now + 86_400_001)) == M.ignore, "timer over 24 h ahead")
        check(timer(NSNumber(value: now - 1)) == M.ignore, "timer in the past")
        check(timer("1796000000000") == M.ignore, "timer end must be a number")
        check(Link.classify(["type": "evil"]) == M.ignore, "unknown type")
        check(Link.classify("not a dictionary") == M.ignore, "not a dictionary")

        // I1: quitting lets the page save its notes first, and says yes to the quit exactly once.
        check(Link.flushScript.contains("await window.waypointFlush()"), "quit awaits the page's flush")
        check(Link.flushWaitS > 0 && Link.flushWaitS <= 3, "quit waits at most 3 s")
        let once = Link.Once()
        check(once.take(), "the first answer quits")
        check(!once.take(), "the page answering after the wait (or the other way round) quits nothing more")

        // K7: close minimizes to the Dock; a full-screen window leaves full screen first and goes back to it.
        var plain = Link.Closer()
        check(plain.close(fullScreen: false) == .minimize, "a window close minimizes at once")
        check(!plain.leftFullScreen(), "leaving full screen by hand minimizes nothing")
        check(!plain.restored(), "a window minimized from a window comes back as a window")
        var full = Link.Closer()
        check(full.close(fullScreen: true) == .leaveFullScreen, "a full-screen close leaves full screen first")
        check(full.leftFullScreen(), "then minimizes once out of full screen")
        check(!full.leftFullScreen(), "and only once")
        check(full.restored(), "back from the Dock it goes full screen again")
        check(!full.restored(), "only for that one restore")
        var stuck = Link.Closer()
        _ = stuck.close(fullScreen: true)
        stuck.cancel()
        check(!stuck.leftFullScreen() && !stuck.restored(), "a full screen that would not end cancels the close")
        // K7 live check: a miniaturize sent while the Space change settles is sometimes dropped, so it is tried
        // again a few times, until the window is in the Dock or has come back from it.
        var retry = Link.Closer()
        _ = retry.close(fullScreen: true)
        _ = retry.leftFullScreen()
        let asked = retry.generation
        check(retry.stillMinimize(asked: asked, isMiniaturized: false), "a dropped minimize is tried again")
        check(!retry.stillMinimize(asked: asked, isMiniaturized: true), "not once it is in the Dock")
        _ = retry.restored()
        check(!retry.stillMinimize(asked: asked, isMiniaturized: false), "not after it came back from the Dock")
        check(Link.minimizeTriesS.count >= 2 && Link.minimizeTriesS.allSatisfy { $0 > 0 && $0 <= 3 },
              "a few tries within 3 s")
        check(Link.fullScreenDelayS > 0 && Link.fullScreenDelayS < 1, "full screen again just after the Dock's animation")

        // O1: the page pauses the Google sync while minimized; the app renews it before the backend's 900 s run out.
        check(Link.minimizedScript(true) == "window.waypointMinimized && window.waypointMinimized(true)", "minimized")
        check(Link.minimizedScript(false) == "window.waypointMinimized && window.waypointMinimized(false)", "back")
        check(Link.pauseRenewS > 0 && Link.pauseRenewS <= 450, "renewed at least twice within the backend's 900 s")

        // The app stays running: a quit request closes the window, except for logout, restart and shutdown.
        func code(_ s: String) -> UInt32 { s.utf8.reduce(0) { $0 << 8 | UInt32($1) } }
        check(!Link.quitAllowed(reason: nil), "Cmd-Q or the Dock's Quit (no reason) only closes the window")
        check(!Link.quitAllowed(reason: code("quia")), "another reason only closes the window")
        for r in ["logo", "rlgo", "rest", "shut", "rrst", "rsdn"] {
            check(Link.quitAllowed(reason: code(r)), "a system quit (\(r)) really quits")
        }
        check(Link.fourCC(code("shut")) == "shut", "four-char codes read back")
        check(Link.menuPages.allSatisfy { p in
            Link.target(URL(string: "waypoint://open?page=\(p.page)")!)?.page == p.page
        }, "every menu bar page opens as a deep link")

        print("\(passed) passed, \(failed.count) failed")
        for name in failed { print("FAIL: \(name)") }
        exit(failed.isEmpty ? 0 : 1)
    }
}
