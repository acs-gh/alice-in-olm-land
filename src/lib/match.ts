// Compares what the actor said with the expected line, word by word.
const key = (w: string) => w.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9]+/g, '')

export type Token = { text: string; key: string }

export function tokens(s: string): Token[] {
  return s.split(/\s+/).filter(Boolean).map((t) => ({ text: t, key: key(t) }))
}

export type Match = { score: number; hit: boolean[]; extra: string[] }

export function compare(expected: string, said: string): Match {
  const e = tokens(expected)
  const s = tokens(said).filter((t) => t.key)
  const ek = e.map((t) => t.key)
  // longest common subsequence over the words
  const n = e.length
  const m = s.length
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0))
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      dp[i][j] = ek[i - 1] && ek[i - 1] === s[j - 1].key ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1])
    }
  }
  const hit = new Array(n).fill(false)
  const used = new Array(m).fill(false)
  let i = n
  let j = m
  while (i > 0 && j > 0) {
    if (ek[i - 1] && ek[i - 1] === s[j - 1].key) {
      hit[i - 1] = true
      used[j - 1] = true
      i--
      j--
    } else if (dp[i - 1][j] >= dp[i][j - 1]) i--
    else j--
  }
  const real = ek.filter(Boolean).length || 1
  const got = hit.filter(Boolean).length
  return { score: got / real, hit, extra: s.filter((_, idx) => !used[idx]).map((t) => t.text) }
}

export const PASS = 0.85
