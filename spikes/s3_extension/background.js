// S3 spike: connect to ws://localhost:8765, send the tab list, focus a tab on {"cmd":"focus","match":"..."}.
let ws = null;

function connect() {
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;
  ws = new WebSocket("ws://localhost:8765");
  ws.onopen = async () => {
    const tabs = await chrome.tabs.query({});
    ws.send(JSON.stringify({ type: "tabs", tabs: tabs.map((t) => ({ id: t.id, windowId: t.windowId, title: t.title, url: t.url })) }));
  };
  ws.onmessage = async (e) => {
    const m = JSON.parse(e.data);
    if (m.cmd !== "focus") return;
    const t0 = performance.now();
    const tabs = await chrome.tabs.query({});
    const q = String(m.match || "").toLowerCase();
    const t = tabs.find((x) => `${x.title} ${x.url}`.toLowerCase().includes(q));
    if (!t) { ws.send(JSON.stringify({ type: "notfound", match: m.match })); return; }
    await chrome.tabs.update(t.id, { active: true });
    await chrome.windows.update(t.windowId, { focused: true });
    ws.send(JSON.stringify({ type: "focused", title: t.title, ms: Math.round(performance.now() - t0) }));
  };
  ws.onclose = () => { ws = null; };
  ws.onerror = () => {};
}

// Service workers sleep; an alarm wakes this one to reconnect.
chrome.alarms.create("reconnect", { periodInMinutes: 0.5 });
chrome.alarms.onAlarm.addListener(connect);
connect();
