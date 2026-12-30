// Room design contests between real accounts on this server (priority 12).
// Week N takes entries, week N+1 collects votes, and from week N+2 the results stand.
import { THEMES, type Theme } from './content.ts'
import type { Db, Sql } from './db.ts'
import { guestRooms, type Hotel, type Room } from './game.ts'
import { themeOf } from './rooms.ts'

export const VOTES_EACH = 3
export const PRIZES = [500, 300, 150]
export const MIN_ENTRIES = 3
export const themeOfRound = (round: number): Theme => THEMES[round % THEMES.length]

export type Design = Pick<Room, 'kind' | 'wall' | 'floor' | 'bed' | 'picture' | 'items'>
/** The server copies the look from the player's own saved room; nothing is taken from the request. */
export function snapshot(h: Hotel, roomId: unknown, theme: Theme): Design | string {
  const r = guestRooms(h).find((r) => r.id === roomId)
  if (!r) return 'Choose one of your guest rooms'
  if (themeOf(r).theme !== theme) return `This round needs a ${theme} themed room (three ${theme} pieces)`
  const { kind, wall, floor, bed, picture, items } = r
  return { kind, wall, floor, bed, picture, items: [...items] }
}

type Entry = { account_id: string; username: string; data: string; created: number; votes: number }
/** Entries with their vote counts, best first; the earlier entry wins a tie. */
export async function standings(db: Sql, round: number) {
  const rows = await db.query<Entry>(
    'SELECT e.account_id, a.username, e.data, e.created, (SELECT COUNT(*) FROM votes v WHERE v.round = e.round AND v.entrant = e.account_id) AS votes FROM entries e JOIN accounts a ON a.id = e.account_id WHERE e.round = $1',
    [round],
  )
  return rows
    .map((r) => ({
      ...r,
      votes: Number(r.votes),
      created: Number(r.created),
      design: JSON.parse(r.data) as Design,
    }))
    .sort((a, b) => b.votes - a.votes || a.created - b.created || a.account_id.localeCompare(b.account_id))
}

/** Prize for a finishing place, only when there was a real contest. */
export const prizeFor = (place: number, entries: number, votes: number) =>
  entries >= MIN_ENTRIES && votes > 0 ? (PRIZES[place] ?? 0) : 0

export async function forget(tx: Db | Sql, accountId: string) {
  await tx.run('DELETE FROM entries WHERE account_id = $1', [accountId])
  await tx.run('DELETE FROM votes WHERE voter = $1 OR entrant = $1', [accountId])
}
