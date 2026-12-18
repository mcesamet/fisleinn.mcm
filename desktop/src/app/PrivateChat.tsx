import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import "./private-chat.css";

type Reply = {viewer?:string; member?:string; email?: string; card?: string; fingerprint?: string; paired?: string; id?: string; text?: string};

export function PrivateChat() {
  const modal = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState<Reply>({});
  const [error, setError] = useState(false);
  const [epoch, reset] = useState(0);
  const active = useRef(0);
  useEffect(() => {
    const dialog = modal.current;
    if (!dialog) return;
    let timer: number | undefined;
    const lock = () => { if (dialog.open) dialog.close(); };
    const refresh = () => {
      window.clearTimeout(timer);
      if (dialog.open) timer = window.setTimeout(lock, 120000);
    };
    const hide = () => { if (document.hidden) lock(); };
    const events = ["focusin", "keydown", "pointerdown", "input"];
    for (const event of events) dialog.addEventListener(event, refresh);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.clearTimeout(timer);
      for (const event of events) dialog.removeEventListener(event, refresh);
      document.removeEventListener("visibilitychange", hide);
    };
  }, []);
  return <>
    <button className="private-launch" onClick={() => modal.current?.showModal()}>Private chat</button>
    <dialog ref={modal} className="private-chat" onClose={()=>{
      active.current++; reset(active.current); setReply({}); setBusy(false); setError(false);
    }}>
      <form key={epoch} autoComplete="off" onSubmit={async e=>{
        e.preventDefault();
        if (busy) return;
        const form=e.currentTarget;
        const action=(e.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
        if(!action)return;
        const data=Object.fromEntries(new FormData(form));
        const fields: Record<string,string[]> = {
          card: [], pair: ["peer","fingerprint"], email: ["email"], send: ["message","access"],
          retry: ["access"], read: ["id","access"], last: [],
        };
        const values = Object.fromEntries((fields[action] ?? []).map(key => [key,data[key]]));
        const request=JSON.stringify({...values,profile:data.profile,password:data.password,action,tor:data.tor==="on"});
        setBusy(true); setError(false); setReply({});
        try {
          const result=await invoke<Reply>("private_chat",{request});
          if(active.current!==epoch)return;
          setReply(result);
          if(action==="send") (form.elements.namedItem("message") as HTMLTextAreaElement).value="";
        } catch {if(active.current===epoch)setError(true)}
        finally {if(active.current===epoch)setBusy(false)}
      }}>
        <header><strong>Private chat · Experimental</strong><button type="button" onClick={()=>modal.current?.close()}>Lock</button></header>
        <p>One verified contact per vault. Ordinary fisleinn.mcm messages stay separate. Locks when hidden or idle for two minutes.</p>
        <fieldset disabled={busy}>
          <label>Vault name<input name="profile" defaultValue="personal" pattern="[a-z0-9\-]{1,40}" required /></label>
          <label>Vault passphrase<input type="password" name="password" minLength={16} required autoComplete="new-password" /></label>
          <details>
            <summary>Pair a contact</summary>
            <p>Exchange signed cards with one person. Compare the full fingerprint over a trusted channel. Pair again with the same contact to upgrade an older vault.</p>
            <button value="card">Show my card and fingerprint</button>
            <label>Contact’s public card<textarea name="peer" spellCheck={false}/></label>
            <label>Fingerprint verified by voice or in person<input name="fingerprint" spellCheck={false}/></label>
            <button value="pair">Pair once</button>
          </details>
          <details>
            <summary>Optional email</summary>
            <label>Local email label<input name="email" type="email" maxLength={254} /></label>
            <p>Encrypted in this vault only. Leave blank to remove. No verification or recovery.</p>
            <button value="email">Save email</button>
          </details>
          <label>Worker access key<input type="password" name="access" autoComplete="off" /></label>
          <label><input type="checkbox" name="tor"/> Use local Tor on port 9050</label>
          <textarea name="message" placeholder="Private message" aria-label="Private message" spellCheck={false}/>
          <button value="send">Encrypt and send</button> <button value="retry">Retry last upload</button>
          <label>Incoming packet ID<input name="id" spellCheck={false}/></label>
          <button value="read">Receive</button> <button value="last">Last received</button>
        </fieldset>
        <output aria-live="polite">
          {busy && "Working…"}
          {error && "Operation failed. Check vault, credentials, pairing and network. Use retry after an upload failure."}
          {reply.email!==undefined && <p>{reply.email || "Email removed"}</p>}
          {reply.card && <><textarea readOnly aria-label="Public card" value={reply.card}/>Fingerprint · {reply.fingerprint}</>}
          {reply.viewer && <p>Your community key · {reply.viewer}</p>}
          {reply.member && <p>Contact’s community key · {reply.member}</p>}
          {reply.paired && <p>Paired · {reply.paired}</p>}
          {reply.id && !reply.text && <p>Share this packet ID with your contact · {reply.id}</p>}
          {reply.text && <p>{reply.text}</p>}
        </output>
      </form>
    </dialog>
  </>;
}
