import { ReportError, fetchReportArchiveGames, fetchReportArchives } from "./playerReport"

export type RatingTimeClass = "bullet" | "blitz" | "rapid" | "daily"

export type RatingRange = "3m" | "6m" | "12m" | "all"

export const RATING_TIME_CLASSES: { id: RatingTimeClass, label: string }[] = [
    { id: "bullet", label: "Bullet" },
    { id: "blitz", label: "Blitz" },
    { id: "rapid", label: "Rapid" },
    { id: "daily", label: "Daily" },
]

export const RATING_RANGES: { id: RatingRange, label: string, title: string, days: number | null }[] = [
    { id: "3m", label: "Past 3 months", title: "Games finished in the last 3 months", days: 90 },
    { id: "6m", label: "Past 6 months", title: "Games finished in the last 6 months", days: 180 },
    { id: "12m", label: "Past 12 months", title: "Games finished in the last 12 months", days: 365 },
    { id: "all", label: "All time", title: "Every archived month on the account", days: null },
]

export interface RatingPoint {
    time: number,
    rating: number,
}

export interface PlayerRatingHistory {
    username: string,
    timeClass: RatingTimeClass,
    points: RatingPoint[],
}

const DAY_MS = 24 * 60 * 60 * 1000
const MONTHS_AT_ONCE = 3

// Archive months look like "2026-12". The end is the first moment of the next month.
function monthEnd(month: string) {
    const [year, monthNumber] = month.split("-").map(Number)
    if (!year || !monthNumber) return null
    return Date.UTC(year, monthNumber, 1)
}

// Real Chess.com ratings, one point per rated standard game in the chosen time
// class. Each Chess.com game record carries the player's rating at game time.
export async function fetchPlayerRatingHistory(
    username: string,
    timeClass: RatingTimeClass,
    range: RatingRange,
    signal: AbortSignal,
    onProgress?: (checked: number, total: number) => void,
): Promise<PlayerRatingHistory> {
    const player = username.trim()
    if (!player) throw new ReportError("Enter a Chess.com username.")
    if (signal.aborted) throw new ReportError("Report cancelled.")

    const archives = await fetchReportArchives(player, signal)
    const days = RATING_RANGES.find(option => option.id === range)?.days ?? null
    const cutoff = days === null ? 0 : Date.now() - days * DAY_MS
    const relevant = cutoff > 0
        ? archives.filter(archive => {
            const end = monthEnd(archive.month)
            return end === null || end > cutoff
        })
        : archives

    const points: RatingPoint[] = []
    const playerKey = player.toLowerCase()
    const total = relevant.length
    let checked = 0
    let nextIndex = total - 1

    onProgress?.(0, total)

    async function readMonth() {
        while (true) {
            if (signal.aborted) throw new ReportError("Report cancelled.")
            const index = nextIndex--
            if (index < 0) return

            const games = await fetchReportArchiveGames(relevant[index], signal)

            for (const game of games) {
                if (!game || !game.rated || game.rules !== "chess" || game.time_class !== timeClass) continue
                if (typeof game.end_time !== "number" || game.end_time <= 0) continue

                const white = game.white?.username?.trim().toLowerCase() === playerKey
                const black = game.black?.username?.trim().toLowerCase() === playerKey
                // Exactly one side must be the player. This drops self-games.
                if (white === black) continue

                const side = white ? game.white : game.black
                const rating = side.rating
                if (typeof rating !== "number" || rating <= 0) continue

                const time = game.end_time * 1000
                if (time < cutoff) continue
                points.push({ time, rating: Math.round(rating) })
            }

            checked++
            onProgress?.(checked, total)
        }
    }

    await Promise.all(Array.from({ length: Math.min(MONTHS_AT_ONCE, total) }, readMonth))
    if (signal.aborted) throw new ReportError("Report cancelled.")

    points.sort((a, b) => a.time - b.time)

    return { username: player, timeClass, points }
}
