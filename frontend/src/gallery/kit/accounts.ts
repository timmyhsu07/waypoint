// The account a run or a cooldown belongs to. The samples say Pro and API; the live log says the provider's id, and a
// cooldown can also name one model ("claude:sonnet"), which is not the whole account, so it keeps its own name.

const NAME: Record<string, string> = {
  Pro: 'Claude Pro', API: 'Anthropic API',
  claude: 'Claude Pro', anthropic: 'Anthropic API', ollama: 'Ollama', chatgpt: 'ChatGPT', gemini: 'Gemini',
}

export const accountOf = (via: string) => NAME[via] ?? via
