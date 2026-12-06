import { expect, test } from 'vitest'
import { addFrame, isFrameHost, isStoryUrl, MAX_FRAMES, runStoryFrames, stepBudget, storyUrl } from './story.js'

const CDN = 'https://scontent-lga3-1.cdninstagram.com/v/t51/123_n.jpg?stp=x&oh=1'
const FB = 'https://video.xx.fbcdn.net/v/t42/abc.jpg'

test('storyUrl takes only an Instagram handle', () => {
  expect(storyUrl('zero2sudo')).toBe('https://www.instagram.com/stories/zero2sudo/')
  expect(storyUrl('a.b_c')).toBe('https://www.instagram.com/stories/a.b_c/')
  for (const bad of ['', 'Zero2sudo', '../x', 'a/b', 'a b', 'x'.repeat(31), 'evil.com/stories']) {
    expect(storyUrl(bad)).toBeNull()
  }
})

test('isStoryUrl: still inside that handle’s story', () => {
  expect(isStoryUrl('https://www.instagram.com/stories/zero2sudo/3512/', 'zero2sudo')).toBe(true)
  expect(isStoryUrl('https://www.instagram.com/stories/zero2sudo/', 'zero2sudo')).toBe(true)
  expect(isStoryUrl('https://www.instagram.com/stories/zero2sudoo/1/', 'zero2sudo')).toBe(false)
  expect(isStoryUrl('https://www.instagram.com/zero2sudo/', 'zero2sudo')).toBe(false)
  expect(isStoryUrl('https://evil.com/stories/zero2sudo/', 'zero2sudo')).toBe(false)
  expect(isStoryUrl('not a url', 'zero2sudo')).toBe(false)
})

test('isFrameHost: only Instagram’s and Facebook’s image hosts, over https', () => {
  expect(isFrameHost(CDN)).toBe(true)
  expect(isFrameHost(FB)).toBe(true)
  expect(isFrameHost('https://evil.com/x.jpg')).toBe(false)
  expect(isFrameHost('https://cdninstagram.com.evil.com/x.jpg')).toBe(false)
  expect(isFrameHost('http://scontent.cdninstagram.com/x.jpg')).toBe(false)
  expect(isFrameHost('data:image/png;base64,AAAA')).toBe(false)
})

test('addFrame keeps CDN frames once each, at most MAX_FRAMES', () => {
  let frames = addFrame([], CDN)
  frames = addFrame(frames, CDN)
  frames = addFrame(frames, 'https://evil.com/x.jpg')
  frames = addFrame(frames, FB)
  expect(frames).toEqual([CDN, FB])
  let many = []
  for (let i = 0; i < 40; i++) many = addFrame(many, `https://s.cdninstagram.com/${i}.jpg`)
  expect(many).toHaveLength(MAX_FRAMES)
})

/** A fake chrome API: one window, tabs that load at once, and a story script that returns `result`. */
function fakeChrome(result, { throwOnScript = false } = {}) {
  const calls = { created: [], removed: [], scripts: [] }
  const api = {
    windows: { getLastFocused: async () => ({ id: 9 }) },
    tabs: {
      create: async (o) => {
        calls.created.push(o)
        return { id: 77 }
      },
      get: async () => ({ id: 77, status: 'complete' }),
      remove: async (id) => {
        calls.removed.push(id)
      },
    },
    scripting: {
      executeScript: async (o) => {
        calls.scripts.push(o)
        if (throwOnScript) throw new Error('Cannot access contents of the page')
        return [{ result }]
      },
    },
  }
  return { api, calls }
}

test('story_frames opens the story in a background tab, keeps CDN frames and closes the tab', async () => {
  const { api, calls } = fakeChrome({ frames: [CDN, CDN, 'https://evil.com/x.jpg', FB] })
  const out = await runStoryFrames({ type: 'story_frames', id: 4, handle: 'zero2sudo' }, api)
  expect(out).toEqual({ type: 'result', id: 4, ok: true, frames: [CDN, FB] })
  expect(calls.created).toEqual([{ url: 'https://www.instagram.com/stories/zero2sudo/', active: false, windowId: 9 }])
  expect(calls.scripts[0].target).toEqual({ tabId: 77 })
  expect(calls.scripts[0].args[0]).toBe('zero2sudo')
  expect(calls.removed).toEqual([77])
})

test('story_frames says when Instagram is signed out, and closes the tab on errors too', async () => {
  const signedOut = fakeChrome({ signed_out: true, frames: [] })
  expect(await runStoryFrames({ type: 'story_frames', id: 5, handle: 'zero2sudo' }, signedOut.api)).toEqual({
    type: 'result',
    id: 5,
    ok: true,
    frames: [],
    signed_out: true,
  })
  expect(signedOut.calls.removed).toEqual([77])

  const broken = fakeChrome(null, { throwOnScript: true })
  const out = await runStoryFrames({ type: 'story_frames', id: 6, handle: 'zero2sudo' }, broken.api)
  expect(out).toEqual({ type: 'result', id: 6, ok: false, error: "Instagram's story page didn't load" })
  expect(broken.calls.removed).toEqual([77])
})

test('story_frames refuses a bad handle without opening anything', async () => {
  const { api, calls } = fakeChrome({ frames: [] })
  const out = await runStoryFrames({ type: 'story_frames', id: 7, handle: '../../evil' }, api)
  expect(out).toEqual({ type: 'result', id: 7, ok: false, error: 'Bad Instagram handle' })
  expect(calls.created).toEqual([])
})

test('stepBudget: the stepping gets what the page load left, so the answer beats the backend’s 60 s', () => {
  expect(stepBudget(1000, 1000)).toBe(45000)
  expect(stepBudget(0, 15000)).toBe(35000) // a 15 s load leaves 35 s: 50 s in all
  expect(stepBudget(0, 48000)).toBe(5000) // never less than 5 s, to read at least the first frame
})
