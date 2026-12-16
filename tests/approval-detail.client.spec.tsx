// @vitest-environment jsdom
/** What an approval asks to do: the command as it will run, or the file or address a tool will touch. */
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ApprovalDetail, approvalSubject } from '../src/client/conversation/ApprovalDetail.tsx'
import type { ApprovalChatNode } from '../src/client/dsh.ts'

afterEach(cleanup)

describe('approvalSubject', () => {
  it('keeps a command whole, its own line breaks included, with the folder it names', () => {
    const command = 'rsync -a ./dist/ ~/Sites/demo/ \\\n  && du -sh ~/Sites/demo'
    expect(approvalSubject('bash', JSON.stringify({ command, workdir: '/work/site' }))).toEqual({ kind: 'command', text: command, folder: '/work/site' })
  })

  it('reads the text a terminal would be sent', () => {
    expect(approvalSubject('terminal_send', JSON.stringify({ text: 'ls -la' }))).toMatchObject({ kind: 'command', text: 'ls -la' })
  })

  it('names the file or the address of any other tool', () => {
    expect(approvalSubject('write', JSON.stringify({ file_path: '/etc/app.conf', content: 'x' }))).toEqual({ kind: 'target', text: '/etc/app.conf' })
    expect(approvalSubject('web_fetch', JSON.stringify({ url: 'https://example.com/a' }))).toEqual({ kind: 'target', text: 'https://example.com/a' })
  })

  it('says nothing when the arguments say nothing', () => {
    for (const raw of ['', '{"command":', '[]', 'null', '{}', '{"command":"  "}', '{"path":3}']) expect(approvalSubject('bash', raw)).toBeUndefined()
  })
})

describe('ApprovalDetail', () => {
  const call = (callId: string, phase: string, args: object): ApprovalChatNode => ({ kind: 'tool-call', data: { root: { callId, phase, name: 'write', argsRaw: JSON.stringify(args) } } })
  const show = (nodes: ApprovalChatNode[], callId = 'b') => {
    const chat = { nodes: new Map(nodes.map((node, i) => [String(i), node])) }
    return render(<ApprovalDetail callId={callId} useChat={select => select(chat)} />)
  }

  it('shows the file of the call the approval waits on, not another one', () => {
    const view = show([{ kind: 'user' }, call('a', 'start', { file_path: '/a' }), call('b', 'start', { file_path: '/b' })])
    expect(view.container.querySelector('[data-vesta-approval="target"]')!.textContent).toBe('/b')
  })

  it('renders nothing for a settled or unknown call, so the card draws no empty panel', () => {
    expect(show([call('b', 'result', { file_path: '/b' })]).container.innerHTML).toBe('')
    expect(show([], 'zz').container.innerHTML).toBe('')
  })
})
