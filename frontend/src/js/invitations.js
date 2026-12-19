import {request} from './api';
import {apiBase,roleLabel,writeSession,readSession,state,canManageUsers} from './store';
import {escapeHtml as esc} from './format';
import {signInWithGoogle} from '../lib/firebase';

function modal(title,markup){
    const box=document.createElement('dialog');
    box.className='modal';
    box.innerHTML=`<div class="modal-close-row"><button type="button" class="icon-button" aria-label="Cerrar">×</button></div>
        <div class="modal-eyebrow">LegalCloud</div><h2>${title}</h2>${markup}<p role="alert"></p>`;
    box.querySelector('button').onclick=()=>box.close();
    box.onclose=()=>box.remove();
    document.body.append(box);
    box.showModal();
    return box;
}

const path='/auth/invitations';
function send(endpoint,data={}){
    return request(endpoint,{method:'POST',body:JSON.stringify(data)});
}

export async function listInvitations(){
    const panel=document.querySelector('#page-content [data-invite-panel]');
    const button=document.querySelector('#page-content [data-invite-new]');
    const token=readSession()?.accessToken;
    const active=()=>panel?.isConnected && state.view==='users' && canManageUsers()
        && token && readSession()?.accessToken===token;
    if(!button || !active())return;
    const states={pending:['Pendiente','processing'],accepted:['Aceptada','open'],cancelled:['Cancelada','closed'],expired:['Vencida','failed'],failed:['Envío fallido','failed'],sending:['Sin confirmar','processing']};
    panel.innerHTML=`<header style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:16px 18px">
        <h2 style="margin:0 auto 0 0;font-size:17px">Invitaciones</h2>
        <select class="filter-select" aria-label="Estado de invitación"><option value="all">Todos los estados</option>
        ${Object.entries(states).map(([id,[name]])=>`<option value="${id}">${name}</option>`).join('')}</select>
        <button class="button button-quiet" data-refresh>Actualizar</button></header>
        <div class="table-wrap"></div>
        <footer style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:12px 18px">
        <span role="status" style="margin-right:auto"></span><small></small>
        <button class="button button-quiet" data-prev>Anterior</button>
        <button class="button button-quiet" data-next>Siguiente</button></footer>`;
    const info=panel.querySelector('[role=status]'),filter=panel.querySelector('select');
    const prev=panel.querySelector('[data-prev]'),next=panel.querySelector('[data-next]');
    let current=1,seq=0;
    const date=value=>new Date(value).toLocaleString('es-PE',{dateStyle:'short',timeStyle:'short'});
    function row(i){
        const [label,tone]=states[i.state];
        const finished=['accepted','cancelled'].includes(i.state);
        return `<tr><td><span class="file-copy"><strong>${esc(i.email)}</strong><small>${i.attempts} ${i.attempts===1?'intento':'intentos'} · ${date(i.sent_at)}</small></span></td>
            <td>${esc(roleLabel[i.role])}</td><td><span class="status-pill ${tone}">${label}</span></td>
            <td>${date(i.resolved_at||i.expires_at)}</td>
            <td>${finished?'—':`<button class="button button-quiet" data-resend="${esc(i.id)}">Reenviar</button>
            <button class="button button-quiet" style="color:var(--danger)" data-cancel="${esc(i.id)}">Cancelar</button>`}</td></tr>`;
    }
    async function refresh(){
        if(!active())return;
        const ticket=++seq;
        try{
            const {items,total,page}=await request(path+'?state='+filter.value+'&page='+current,{cache:'no-store'});
            if(ticket!==seq || !active())return;
            current=page;
            panel.querySelector('.table-wrap').innerHTML=items.length?`<table class="data-table"><thead><tr><th>Correo y último intento</th><th>Rol</th><th>Estado</th><th>Vence o finalizó</th><th>Acciones</th></tr></thead><tbody>${items.map(row).join('')}</tbody></table>`:'<p style="padding:0 18px">No hay invitaciones para mostrar.</p>';
            panel.querySelector('footer small').textContent=total?((page-1)*10+1)+'–'+Math.min(page*10,total)+' de '+total:'';
            prev.hidden=next.hidden=total<=10;
            prev.disabled=page===1;
            next.disabled=page*10>=total;
         }catch(e){
            if(active() && ticket===seq){
                panel.querySelector('.table-wrap').replaceChildren();
                panel.querySelector('footer small').textContent='';
                info.textContent=e.message;
            }
        }
    }
    filter.onchange=()=>{current=1;info.textContent='';refresh();};
    prev.onclick=()=>{current--;refresh();};
    next.onclick=()=>{current++;refresh();};
    panel.querySelector('[data-refresh]').onclick=()=>{info.textContent='';refresh();};
    panel.onclick=async e=>{
        const b=e.target.closest('[data-resend],[data-cancel]');
        if(!b || !active())return;
        const {cancel,resend}=b.dataset;
        if(cancel && !confirm('¿Cancelar esta invitación e invalidar su enlace?'))return;
        b.disabled=true;
        try{
            await send(path+'/'+(cancel||resend)+'/'+(cancel?'cancel':'resend'));
            info.textContent=cancel?'Invitación cancelada.':'Invitación reenviada. El enlace anterior dejó de funcionar.';
        }catch(err){info.textContent=err.message;}
        finally{b.disabled=false;await refresh();}
    };
    button.onclick=()=>{
        if(!active())return;
        const box=modal('Invitar usuario',`<p class="modal-description">Enviaremos un enlace válido por 48 horas. La persona debe ingresar con la cuenta de Google invitada.</p>
        <form class="form-stack"><label>Correo de Google<input type="email" name="email" required maxlength="254"></label>
        <label>Rol<select name="role">${document.querySelector('#user-modal select[name=role]').innerHTML}</select></label>
        <div class="form-actions"><button class="button button-primary">Enviar invitación</button></div></form>`);
        box.dataset.inviteForm='';
        box.querySelector('form').onsubmit=async e=>{
            e.preventDefault();e.stopPropagation();
            if(!active()){box.close();return;}
            const b=e.currentTarget.querySelector('button');
            b.disabled=true;
            try{
                await send(path,Object.fromEntries(new FormData(e.currentTarget)));
                filter.value='all';current=1;box.close();info.textContent='Invitación enviada.';
            }catch(err){box.querySelector('p[role=alert]').textContent=err.message;}
            finally{b.disabled=false;await refresh();}
        };
    };
    await refresh();
}

async function post(path,body){
    const r=await fetch(apiBase+path,{method:'POST',headers:{Accept:'application/json','Content-Type':'application/json'},body:JSON.stringify(body)});
    const result=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(result.message||'No se pudo completar la solicitud.');
    return result;
}

export async function googleSession(body){
    const session=await post('/auth/google',body);
    if(!session.profiles)return session;
    const profileId=await new Promise(resolve=>{
        const box=modal('Elige una empresa','<p class="modal-description">Accede con el rol asignado en cada equipo.</p><div class="form-stack"></div>');
        box.addEventListener('close',()=>resolve(null));
        for(const profile of session.profiles){
            const b=document.createElement('button');
            b.className='button button-quiet';
            b.textContent=profile.company+' · '+roleLabel[profile.role];
            b.onclick=()=>{resolve(profile.id);box.close();};
            box.querySelector('.form-stack').append(b);
        }
    });
    return profileId?post('/auth/google',{...body,profileId}):null;
}

export async function invitationBoot(){
    const invitation=new URLSearchParams(location.hash.slice(1)).get('invitacion');
    if(!invitation)return;
    const box=modal('Invitación al equipo','<p class="modal-description">Comprobando el enlace…</p>');
    const p=box.querySelector('.modal-description');
    box.addEventListener('close',()=>history.replaceState(null,'',location.pathname));
    try{
        const data=await post('/auth/invitation',{invitation});
        p.textContent=`Te invitan a ${data.company} como ${roleLabel[data.role]}. Usa la cuenta de Google que recibió el correo. Al aceptar entrarás en esta empresa.`;
        const b=document.createElement('button');
        b.textContent='Aceptar con Google';
        b.className='button button-primary';
        box.append(b);
        b.onclick=async()=>{
            b.disabled=true;
            try{
                const {user}=await signInWithGoogle();
                const session=await googleSession({invitation,idToken:await user.getIdToken(true)});
                writeSession({accessToken:session.accessToken,user:{...session.user,home:session.home},organization:session.organization});
                location.replace('/dashboard');
            }catch(e){box.querySelector('[role=alert]').textContent=e.message;b.disabled=false;}
        };
    }catch(e){p.textContent=e.message;}
}
