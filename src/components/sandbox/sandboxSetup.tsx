"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { Chess, SQUARES } from "chess.js"
import type { Color, PieceSymbol, Square } from "chess.js"
import PieceSVG from "@/components/svg/piece"

interface PlacedPiece {
    color: Color,
    type: PieceSymbol,
}

type BoardPieces = Partial<Record<Square, PlacedPiece>>
type Tool = { kind: "piece", color: Color, type: PieceSymbol } | { kind: "erase" }

const STORAGE_KEY = "sandboxSetup"
const START_FEN = new Chess().fen()

const PIECE_ORDER: PieceSymbol[] = ["k", "q", "r", "b", "n", "p"]
const PIECE_NAMES: Record<PieceSymbol, string> = {
    k: "King",
    q: "Queen",
    r: "Rook",
    b: "Bishop",
    n: "Knight",
    p: "Pawn",
}
const VALID_SQUARES = new Set<string>(SQUARES)
const VALID_TYPES = new Set<string>(PIECE_ORDER)

function colorName(color: Color) {
    return color === "w" ? "White" : "Black"
}

function piecesFromFen(fen: string): BoardPieces {
    let chess: Chess
    try {
        chess = new Chess(fen)
    } catch {
        chess = new Chess()
    }

    const pieces: BoardPieces = {}
    for (const row of chess.board()) {
        for (const cell of row) {
            if (cell) pieces[cell.square] = { color: cell.color, type: cell.type }
        }
    }
    return pieces
}

// The board area uses castling rights only when the king and the rook stand
// on their home squares. A sandbox only needs them to look like a real game.
function buildFen(pieces: BoardPieces, turn: Color) {
    const rows: string[] = []
    for (let rank = 7; rank >= 0; rank--) {
        let row = ""
        let empty = 0
        for (let file = 0; file < 8; file++) {
            const square = `${String.fromCharCode(97 + file)}${rank + 1}` as Square
            const piece = pieces[square]
            if (!piece) {
                empty++
                continue
            }
            if (empty) {
                row += empty
                empty = 0
            }
            row += piece.color === "w" ? piece.type.toUpperCase() : piece.type
        }
        if (empty) row += empty
        rows.push(row)
    }

    const has = (square: Square, color: Color, type: PieceSymbol) => {
        const piece = pieces[square]
        return piece?.color === color && piece?.type === type
    }

    let castling = ""
    if (has("e1", "w", "k")) {
        if (has("h1", "w", "r")) castling += "K"
        if (has("a1", "w", "r")) castling += "Q"
    }
    if (has("e8", "b", "k")) {
        if (has("h8", "b", "r")) castling += "k"
        if (has("a8", "b", "r")) castling += "q"
    }

    return `${rows.join("/")} ${turn} ${castling || "-"} - 0 1`
}

function positionProblem(fen: string): string | null {
    let chess: Chess
    try {
        chess = new Chess(fen)
    } catch (error) {
        const message = error instanceof Error ? error.message : ""
        if (message.includes("missing white king")) return "Add one white king."
        if (message.includes("missing black king")) return "Add one black king."
        if (message.includes("too many white kings")) return "White can have only one king."
        if (message.includes("too many black kings")) return "Black can have only one king."
        if (message.includes("edge rows")) return "Pawns cannot be on the first or last rank."
        return "This position is not valid."
    }

    const turn = chess.turn()
    const opponent = turn === "w" ? "b" : "w"
    for (const row of chess.board()) {
        for (const cell of row) {
            if (cell?.type === "k" && cell.color === opponent && chess.isAttacked(cell.square, turn)) {
                return `${colorName(opponent)} is in check, but it is ${colorName(turn)}'s turn.`
            }
        }
    }

    return null
}

function loadSaved(): { pieces: BoardPieces, turn: Color } | null {
    try {
        const raw = localStorage.getItem(STORAGE_KEY)
        if (!raw) return null

        const value = JSON.parse(raw) as { pieces?: unknown, turn?: unknown }
        if (!value?.pieces || typeof value.pieces !== "object") return null

        const pieces: BoardPieces = {}
        for (const [square, rawPiece] of Object.entries(value.pieces as Record<string, unknown>)) {
            if (!VALID_SQUARES.has(square) || !rawPiece || typeof rawPiece !== "object") continue

            const { color, type } = rawPiece as { color?: unknown, type?: unknown }
            if (color !== "w" && color !== "b") continue
            if (typeof type !== "string" || !VALID_TYPES.has(type)) continue

            pieces[square as Square] = { color, type: type as PieceSymbol }
        }

        return { pieces, turn: value.turn === "b" ? "b" : "w" }
    } catch {
        return null
    }
}

function selectedClass(selected: boolean) {
    return selected
        ? "bg-backgroundBoxBoxHighlighted text-black font-extrabold"
        : "bg-backgroundBoxBox hover:bg-backgroundBoxBoxHover text-foreground font-bold"
}

export default function SandboxSetup() {
    const router = useRouter()

    const [pieces, setPieces] = useState<BoardPieces>(() => piecesFromFen(START_FEN))
    const [turn, setTurn] = useState<Color>("w")
    const [tool, setTool] = useState<Tool>({ kind: "piece", color: "w", type: "p" })
    const [flipped, setFlipped] = useState(false)
    const [squareSize, setSquareSize] = useState(60)
    const [loaded, setLoaded] = useState(false)

    useEffect(() => {
        const saved = loadSaved()
        if (saved) {
            setPieces(saved.pieces)
            setTurn(saved.turn)
        }
        setLoaded(true)
    }, [])

    useEffect(() => {
        if (!loaded) return
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ pieces, turn }))
        } catch {
            // The setup still works in memory when storage is full.
        }
    }, [pieces, turn, loaded])

    useEffect(() => {
        function resize() {
            const width = window.innerWidth - 48
            const height = window.innerHeight - 260
            setSquareSize(Math.max(36, Math.min(64, Math.floor(Math.min(width, height) / 8))))
        }

        resize()
        window.addEventListener("resize", resize)
        return () => window.removeEventListener("resize", resize)
    }, [])

    const fen = useMemo(() => buildFen(pieces, turn), [pieces, turn])
    const problem = useMemo(() => positionProblem(fen), [fen])

    const boardSquares = useMemo(() => {
        const squares: { square: Square, light: boolean, bottom: boolean, left: boolean }[] = []
        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                const file = flipped ? 7 - col : col
                const rank = flipped ? row : 7 - row
                const square = `${String.fromCharCode(97 + file)}${rank + 1}` as Square
                squares.push({ square, light: (file + rank) % 2 === 1, bottom: row === 7, left: col === 0 })
            }
        }
        return squares
    }, [flipped])

    function applyTool(square: Square) {
        setPieces(previous => {
            const next = { ...previous }
            if (tool.kind === "erase") {
                delete next[square]
            } else {
                next[square] = { color: tool.color, type: tool.type }
            }
            return next
        })
    }

    function setStartingPosition() {
        setPieces(piecesFromFen(START_FEN))
        setTurn("w")
    }

    function clearBoard() {
        setPieces({})
    }

    function useInSandbox() {
        if (problem) return
        router.push(`/?sandbox=${encodeURIComponent(fen)}`)
    }

    const toolLabel = tool.kind === "erase"
        ? "Remove piece"
        : `${colorName(tool.color)} ${PIECE_NAMES[tool.type].toLowerCase()}`

    return (
        <div className="w-full max-w-[1050px] mx-auto flex flex-col gap-4 py-2">
            <div className="flex flex-col gap-1">
                <h1 className="text-3xl font-extrabold text-foreground">Sandbox setup</h1>
                <p className="text-foregroundGrey">
                    Set up any chess position, one piece at a time. Then open it in the sandbox to analyze moves.
                    No PGN is needed.
                </p>
            </div>

            <div className="bg-backgroundBox rounded-borderRoundness p-4 flex flex-col gap-4">
                <div className="flex flex-col vertical:flex-row gap-4">
                    <div className="flex justify-center vertical:justify-start">
                        <div
                            className="grid w-fit h-fit relative rounded-borderRoundness overflow-hidden"
                            style={{ gridTemplateColumns: `repeat(8, ${squareSize}px)` }}
                        >
                            {boardSquares.map(({ square, light, bottom, left }) => {
                                const piece = pieces[square]
                                const label = piece
                                    ? `${square} ${colorName(piece.color).toLowerCase()} ${PIECE_NAMES[piece.type].toLowerCase()}`
                                    : `${square} empty`

                                return (
                                    <button
                                        key={square}
                                        type="button"
                                        aria-label={label}
                                        title={label}
                                        onClick={() => applyTool(square)}
                                        className={`relative flex items-center justify-center ${light ? "bg-whiteBoard" : "bg-blackBoard"}`}
                                        style={{ width: squareSize, height: squareSize }}
                                    >
                                        {bottom ? (
                                            <span className={`absolute bottom-0.5 right-1 text-[10px] font-bold leading-none pointer-events-none ${light ? "text-black/50" : "text-white/60"}`}>
                                                {square[0]}
                                            </span>
                                        ) : ""}
                                        {left ? (
                                            <span className={`absolute top-0.5 left-1 text-[10px] font-bold leading-none pointer-events-none ${light ? "text-black/50" : "text-white/60"}`}>
                                                {square[1]}
                                            </span>
                                        ) : ""}
                                        {piece ? (
                                            <PieceSVG
                                                piece={piece.type}
                                                color={piece.color}
                                                size={squareSize}
                                                className="relative z-[1] pointer-events-none"
                                            />
                                        ) : ""}
                                    </button>
                                )
                            })}
                        </div>
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col gap-3">
                        <div className="flex flex-col gap-1.5">
                            <span className="text-[11px] uppercase tracking-wide font-extrabold text-foregroundGrey">Piece to place</span>
                            <p className="text-xs text-foregroundGrey">
                                Pick a piece, then click a square to place it. Click squares again to add more pieces, or use Remove to clear a square.
                            </p>

                            <div className="flex flex-col gap-1.5">
                                {(["w", "b"] as Color[]).map(color => (
                                    <div key={color} className="flex flex-col gap-1">
                                        <span className="text-xs font-bold text-foregroundGrey">{colorName(color)}</span>
                                        <div className="flex flex-row flex-wrap gap-1.5">
                                            {PIECE_ORDER.map(type => {
                                                const selected = tool.kind === "piece" && tool.color === color && tool.type === type
                                                const name = `${colorName(color)} ${PIECE_NAMES[type].toLowerCase()}`

                                                return (
                                                    <button
                                                        key={`${color}-${type}`}
                                                        type="button"
                                                        title={name}
                                                        aria-label={name}
                                                        aria-pressed={selected}
                                                        onClick={() => setTool({ kind: "piece", color, type })}
                                                        className={`w-11 h-11 flex items-center justify-center rounded-borderRoundness transition-colors ${selected ? "bg-backgroundBoxBoxHighlighted ring-2 ring-backgroundBoxBoxHighlighted" : "bg-backgroundBoxBox hover:bg-backgroundBoxBoxHover"}`}
                                                    >
                                                        <PieceSVG piece={type} color={color} size={32} className="pointer-events-none" />
                                                    </button>
                                                )
                                            })}
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div className="flex flex-row flex-wrap items-center gap-2 mt-1">
                                <button
                                    type="button"
                                    aria-pressed={tool.kind === "erase"}
                                    onClick={() => setTool({ kind: "erase" })}
                                    className={`px-3 py-1.5 rounded-borderRoundness text-xs transition-colors ${selectedClass(tool.kind === "erase")}`}
                                >
                                    Remove piece
                                </button>
                                <span className="text-xs text-foregroundGrey">Selected: <span className="font-bold text-foreground">{toolLabel}</span></span>
                            </div>
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <span className="text-[11px] uppercase tracking-wide font-extrabold text-foregroundGrey">Side to move</span>
                            <div className="flex flex-row gap-1.5">
                                {(["w", "b"] as Color[]).map(color => {
                                    const selected = turn === color

                                    return (
                                        <button
                                            key={color}
                                            type="button"
                                            aria-pressed={selected}
                                            onClick={() => setTurn(color)}
                                            className={`px-3 py-1.5 rounded-borderRoundness text-sm transition-colors ${selectedClass(selected)}`}
                                        >
                                            {colorName(color)}
                                        </button>
                                    )
                                })}
                            </div>
                        </div>

                        <div className="flex flex-row flex-wrap gap-1.5">
                            <button
                                type="button"
                                onClick={setStartingPosition}
                                className="px-3 py-1.5 rounded-borderRoundness bg-backgroundBoxBox hover:bg-backgroundBoxBoxHover text-foreground font-bold text-xs transition-colors"
                            >
                                Starting position
                            </button>
                            <button
                                type="button"
                                onClick={clearBoard}
                                className="px-3 py-1.5 rounded-borderRoundness bg-backgroundBoxBox hover:bg-backgroundBoxBoxHover text-foreground font-bold text-xs transition-colors"
                            >
                                Clear board
                            </button>
                            <button
                                type="button"
                                onClick={() => setFlipped(previous => !previous)}
                                className="px-3 py-1.5 rounded-borderRoundness bg-backgroundBoxBox hover:bg-backgroundBoxBoxHover text-foreground font-bold text-xs transition-colors"
                            >
                                Flip board
                            </button>
                        </div>

                        <div className="flex flex-col gap-2 mt-auto">
                            <p className={`text-xs font-bold ${problem ? "text-highlightMistake" : "text-foregroundGrey"}`} role="status">
                                {problem ?? `Position ready. ${colorName(turn)} to move.`}
                            </p>
                            <button
                                type="button"
                                onClick={useInSandbox}
                                disabled={Boolean(problem)}
                                className="h-12 px-5 rounded-borderRoundness text-lg font-extrabold bg-backgroundBoxBoxHighlighted hover:bg-backgroundBoxBoxHighlightedHover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                Use in sandbox →
                            </button>
                            <p className="text-xs text-foregroundGrey">
                                Opens in the analyzer as a sandbox. Make moves on the board to rate them, or ask the engine for the next move.
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            <div className="bg-backgroundBox rounded-borderRoundness p-4 flex flex-col gap-1">
                <h2 className="font-extrabold text-foreground">How it works</h2>
                <ol className="list-decimal pl-5 text-xs text-foregroundGrey leading-relaxed flex flex-col gap-0.5">
                    <li>Place the pieces and pick the side to move.</li>
                    <li>Select Use in sandbox. The engine evaluates the position.</li>
                    <li>Make moves on the board. Each move gets a rating and shows the best move.</li>
                </ol>
            </div>
        </div>
    )
}
