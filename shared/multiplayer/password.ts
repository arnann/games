// Used by all games only when a public server asks for a room passphrase.
export function askRoomPassword(mode: 'create' | 'join', done: (value: string | null) => void) {
  const create = mode === 'create'
  const dialog = document.createElement('dialog')
  const host = document.createElement('div')
  dialog.append(host)
  dialog.style.cssText = 'padding:0;border:0;border-radius:18px;box-shadow:0 0 0 100vmax #081328aa'
  const root = host.attachShadow({ mode: 'open' })
  root.innerHTML = `<style>
    :host{display:block;padding:26px;border:none;border-radius:18px;background:#f7fafc;color:#19263b;font:16px/1.6 system-ui;max-width:80vw;box-shadow:0 16px 70px #0005}
    strong{font-size:21px}
    p{font-size:14px;color:#506381;margin:8px 0}
    input{width:100%;box-sizing:border-box;font:inherit;border:1px solid #a6b6cb;background:white;color:#162039;padding:9px;border-radius:9px}
    footer{display:flex;gap:12px;margin-top:20px;justify-content:flex-end}
    button{cursor:pointer;color:#142338;background:#e1e9f3;font:600 15px system-ui;border:0;border-radius:8px;padding:10px 20px}
    button[type=submit]{background:#245ec5;color:white}
  </style>
  <form><strong>${create ? '设置房间口令（可选）' : '请输入房间口令'}</strong>
  <p>${create ? '留空即可免口令加入。口令需单独告诉朋友。' : '邀请链接不含口令，请向房主索取。'}</p>
  <input type="password" aria-label="房间口令" autocomplete="off" placeholder="4 至 48 个字符" minlength="4" maxlength="48" ${create ? '' : 'required'} />
  <footer><button type="button">取消</button><button type="submit">${create ? '创建房间' : '加入房间'}</button></footer></form>`
  const input = root.querySelector('input')!
  root.querySelector('form')!.onsubmit = (e) => {
    e.preventDefault()
    done(input.value)
  }
  root.querySelector('button')!.onclick = () => done(null)
  dialog.oncancel = () => done(null)
  document.body.append(dialog)
  dialog.showModal()
  input.focus()
  return dialog
}
