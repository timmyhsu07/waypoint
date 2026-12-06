// Waypoint extension service worker (L2, L3). Keeps one WebSocket to the local Waypoint backend, sends the
// whole tab list whenever a tab changes, and runs the commands the backend relays from the switcher.
// Talks to nothing but 127.0.0.1:8787. No polling: tab events push; the ping only keeps the socket (and so
// this worker) alive, and the alarm only reconnects after the worker slept or the backend restarted.

import { groupsOut, relevantChange, runCommand, snapshot } from './tabs.js'

const URL = 'ws://127.0.0.1:8787/api/tabs/ws'
const PING_MS = 20_000
const RETRY_MS = 2_000
const DEBOUNCE_MS = 200

/** @type {WebSocket | null} */
let ws = null
/** @type {ReturnType<typeof setInterval> | undefined} */
let ping
/** @type {ReturnType<typeof setTimeout> | undefined} */
let pending

/**
 * An id for this Chrome session: chrome.storage.session forgets it when Chrome quits (or the extension
 * reloads), so the backend never takes a window id from an earlier session for the same window.
 * @returns {Promise<string>}
 */
async function sessionId() {
  const got = await chrome.storage.session.get('session')
  if (typeof got.session === 'string') return got.session
  const session = crypto.randomUUID()
  await chrome.storage.session.set({ session })
  return session
}

async function sendTabs() {
  if (!ws || ws.readyState !== WebSocket.OPEN) return
  const [all, groups, session] = await Promise.all([chrome.tabs.query({}), chrome.tabGroups.query({}), sessionId()])
  const tabs = snapshot(all)
  ws.send(JSON.stringify({ type: 'tabs', tabs, groups: groupsOut(groups, tabs), session }))
}

function schedule() {
  clearTimeout(pending)
  pending = setTimeout(sendTabs, DEBOUNCE_MS)
}

/** @param {any} msg */
async function onCommand(msg) {
  if (msg.type === 'reload') {
    chrome.runtime.reload()
    return
  }
  const result = await runCommand(msg, chrome)
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(result))
}

function connect() {
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return
  const sock = new WebSocket(URL)
  ws = sock
  sock.onopen = () => {
    ping = setInterval(() => sock.send(JSON.stringify({ type: 'ping' })), PING_MS)
    sendTabs()
  }
  sock.onmessage = (e) => {
    let msg
    try {
      msg = JSON.parse(e.data)
    } catch {
      return
    }
    if (msg && typeof msg === 'object' && msg.type !== 'ack') onCommand(msg)
  }
  sock.onclose = () => {
    clearInterval(ping)
    if (ws === sock) ws = null
    setTimeout(connect, RETRY_MS)
  }
  sock.onerror = () => {}
}

for (const event of [
  chrome.tabs.onCreated,
  chrome.tabs.onRemoved,
  chrome.tabs.onActivated,
  chrome.tabs.onMoved,
  chrome.tabs.onAttached,
  chrome.tabs.onDetached,
  chrome.tabs.onReplaced,
]) {
  event.addListener(schedule)
}
chrome.tabs.onUpdated.addListener((_id, changeInfo) => {
  if (relevantChange(changeInfo)) schedule()
})
for (const event of [chrome.tabGroups.onCreated, chrome.tabGroups.onUpdated, chrome.tabGroups.onRemoved]) {
  event.addListener(schedule)
}

chrome.alarms.create('reconnect', { periodInMinutes: 0.5 })
chrome.alarms.onAlarm.addListener(connect)
chrome.runtime.onStartup.addListener(connect)
chrome.runtime.onInstalled.addListener(connect)
connect()
