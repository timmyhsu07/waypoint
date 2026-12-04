-- Async JSON requests to the Waypoint backend (127.0.0.1:8787).
-- A request that cannot be delivered (backend down, or a 5xx) is kept under its key and re-sent
-- every 5 s, oldest first, until it lands. A newer request with the same key replaces it.

local M = {}

local BASE = "http://127.0.0.1:8787"
local RETRY_S = 5
local log = hs.logger.new("wp.backend", "info")

M.pending = {} -- key -> {seq, method, path, body, key, onOk}
M.latest = {} -- key -> seq of the newest request sent under that key
M.seq = 0
M.retryTimer = nil

function M.pendingCount()
  local n = 0
  for _ in pairs(M.pending) do
    n = n + 1
  end
  return n
end

local function armRetry()
  if M.retryTimer and M.retryTimer:running() then
    return
  end
  M.retryTimer = hs.timer.doAfter(RETRY_S, function()
    local items = {}
    for _, it in pairs(M.pending) do
      items[#items + 1] = it
    end
    table.sort(items, function(a, b)
      return a.seq < b.seq
    end)
    M.pending = {}
    for _, it in ipairs(items) do
      M.send(it.method, it.path, it.body, it.key, it.onOk)
    end
  end)
end

-- key defaults to "METHOD path". Callers give finer keys when different bodies on one path must
-- not replace each other while waiting (a scan of Space A and a later scan of Space B).
-- onOk(status, body) runs after a 2xx reply, including one that lands on a retry.
function M.send(method, path, body, key, onOk)
  key = key or (method .. " " .. path)
  M.seq = M.seq + 1
  local n = M.seq
  M.latest[key] = n
  M.pending[key] = nil -- superseded by this request

  local ok, data = pcall(hs.json.encode, body or {})
  if not ok or not data then
    log.e("cannot encode " .. key)
    return
  end
  hs.http.doAsyncRequest(BASE .. path, method, data, { ["Content-Type"] = "application/json" }, function(status, resp)
    if status >= 200 and status < 300 then
      if onOk then
        local done, err = pcall(onOk, status, resp)
        if not done then
          log.e(key .. " onOk: " .. tostring(err))
        end
      end
      return
    elseif status >= 400 and status < 500 then
      log.w(string.format("%s -> %d %s", key, status, tostring(resp):sub(1, 300)))
    elseif M.latest[key] == n then
      M.pending[key] = { seq = n, method = method, path = path, body = body, key = key, onOk = onOk }
      armRetry()
    end
  end)
end

return M
