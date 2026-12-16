/**
 * What an approval asks to do, under its reason: the command exactly as it will run (and the folder, when she names
 * one), or the file or address the tool will touch. DSH's own detail shows a command only, so a write outside the
 * workspace asked for a yes without saying which file. The text comes from the pending tool call's own arguments;
 * nothing is shortened. The box and its type are the stylesheet's (styles/chat-cards.css).
 */
import type { ApprovalDetailProps } from '../dsh.ts'

/** The arguments that name a target, in the order they are looked for. */
const TARGET_KEYS = ['file_path', 'path', 'url'] as const

/** What to show for one pending call. */
export interface ApprovalSubject {
  kind: 'command' | 'target'
  text: string
  /** The folder a command runs in, when the call names one. */
  folder?: string | undefined
}

const text = (value: unknown): string | undefined => typeof value === 'string' && value.trim() !== '' ? value : undefined

/**
 * Read a pending call's subject from its arguments.
 * @param name - the tool's name.
 * @param argsRaw - the call's arguments as JSON text.
 * @returns the command or target, or undefined when the call names neither (or its arguments do not parse).
 */
export function approvalSubject(name: string, argsRaw: string): ApprovalSubject | undefined {
  let args: unknown
  try { args = JSON.parse(argsRaw) } catch { return undefined }
  if (typeof args !== 'object' || args === null) return undefined
  const read = args as Record<string, unknown>
  // `terminal_send` types its text into a running terminal: that text is the command.
  const command = text(name === 'terminal_send' ? read.text : read.command)
  if (command !== undefined) return { kind: 'command', text: command, folder: text(read.workdir) }
  for (const key of TARGET_KEYS) {
    const target = text(read[key])
    if (target !== undefined) return { kind: 'target', text: target }
  }
  return undefined
}

/**
 * The approval card's detail seat.
 * @param props - the correlated call's id and DSH's chat reader.
 * @returns the command or target, or nothing.
 */
export function ApprovalDetail({ callId, useChat }: ApprovalDetailProps) {
  // Two strings, not an object: DSH's reader compares what the selector returns.
  const name = useChat(chat => pendingCall(chat.nodes.values(), callId)?.name)
  const argsRaw = useChat(chat => pendingCall(chat.nodes.values(), callId)?.argsRaw)
  const subject = name === undefined || argsRaw === undefined ? undefined : approvalSubject(name, argsRaw)
  if (subject === undefined) return null
  return (
    <>
      {subject.folder === undefined ? null : <span data-vesta-approval-folder="">{subject.folder}</span>}
      <code data-vesta-approval={subject.kind}>{subject.text}</code>
    </>
  )
}

type ChatNodes = ReturnType<Parameters<Parameters<ApprovalDetailProps['useChat']>[0]>[0]['nodes']['values']>

/** The call the approval waits on, while it waits. */
function pendingCall(nodes: ChatNodes, callId: string): { name: string; argsRaw: string } | undefined {
  for (const node of nodes) {
    if (node.kind !== 'tool-call') continue
    const root = node.data?.root
    if (root?.callId === callId && root.phase === 'start' && typeof root.name === 'string' && typeof root.argsRaw === 'string') {
      return { name: root.name, argsRaw: root.argsRaw }
    }
  }
  return undefined
}
