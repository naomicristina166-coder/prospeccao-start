import { db, supabase } from './db.js';

const $ = id => document.getElementById(id);

/* ================= regras de prospecção ================= */
const SIGNALS = [
  ['noSite', 'Não tem site', 30],
  ['oldSite', 'Tem site, mas antigo ou ruim no celular', 18],
  ['dmSales', 'Vende ou agenda na mão pelo direct/WhatsApp', 15],
  ['products', 'Vende produtos (tem cardápio, peças, itens)', 8],
  ['team', 'Tem equipe, filiais ou estoque pra controlar', 12],
  ['recurring', 'Clientes voltam sempre (agenda, assinatura, fidelidade)', 8],
  ['active', 'Posta com frequência e tem engajamento', 10],
  ['reviews', 'Muitas avaliações no Google / clientes de verdade', 9],
];
const OFFERS = {
  siteAluga: 'Site alugado (mensalidade)', siteFixo: 'Site fixo (paga uma vez)', catalogo: 'Catálogo online',
  gestao: 'Sistema de gestão (estoque e equipe)', app: 'Aplicativo da empresa', auto: 'Automação de atendimento'
};
const STAGES = ['Encontrada','Qualificada','Abordada','Respondeu','Reunião','Proposta enviada','Fechou','Não agora'];
let LEADS = [], CLIENTS = [], PAYS = [];
let col = null, ccol = null, pcol = null, editing = null, cEditing = null, pEditing = null;

function score(s){ let n = 0; for (const [k,,w] of SIGNALS) if (s[k]) n += w; if (s.noSite && s.oldSite) n -= 18; return Math.max(0, Math.min(100, n)); }
function temp(n){ return n >= 55 ? 'hot' : n >= 30 ? 'warm' : 'cold'; }
function tempLabel(t){ return t === 'hot' ? '🔥 Quente' : t === 'warm' ? 'Morna' : 'Fria'; }
function offersFor(l){ return offers({ ...(l.signals || {}), _big: l.size === 'Grande' }); }
function offers(s){
  const o = [];
  if (s.team || s._big) o.push('gestao');
  if (s.products && s.dmSales) o.push('catalogo');
  if (s.noSite || s.oldSite) o.push(s.reviews || s.team ? 'siteFixo' : 'siteAluga');
  if (s.recurring) o.push('app');
  if (s.dmSales && !o.includes('catalogo')) o.push('auto');
  if (!o.length) o.push('siteAluga');
  return o;
}
function why(s){
  const w = [];
  if (s.noSite) w.push('quem pesquisa no Google não acha vocês');
  if (s.oldSite) w.push('o site atual não ajuda quem chega pelo celular');
  if (s.dmSales) w.push('responder pedido por pedido no direct toma o dia');
  if (s.team) w.push('controlar estoque e equipe na mão gera erro');
  if (s.recurring) w.push('cliente que volta sempre merece um jeito fácil de agendar ou comprar');
  return w;
}
function message(l){
  const s = l.signals || {}, o = offers(s)[0], first = (l.name || '').trim();
  const elogio = l.praise ? `vi o perfil de vocês e ${l.praise}! ` : 'vi o perfil de vocês e curti muito o trabalho! ';
  const dor = why(s)[0] || 'dá pra vender mais com uma presença digital mais forte';
  const pitch = {
    siteAluga: 'Ajudo empresas a ter um site profissional sem pagar caro de uma vez: vocês pagam uma mensalidade e eu cuido de tudo, inclusive das atualizações.',
    siteFixo: 'Eu crio sites profissionais, que abrem rápido no celular e aparecem no Google, e o site fica de vocês.',
    catalogo: 'Eu monto catálogos online: o cliente vê tudo com foto e preço e já manda o pedido pronto no WhatsApp.',
    gestao: 'Eu crio sistemas simples de gestão: estoque, equipe e vendas num lugar só, no celular.',
    app: 'Eu crio aplicativos pra empresas: o cliente agenda, compra e recebe novidades direto no celular.',
    auto: 'Eu crio automações de atendimento, pra responder as dúvidas comuns e organizar os pedidos sozinho.'
  }[o];
  return `Oi, ${first ? 'pessoal da ' + first : 'tudo bem'}! ${elogio}\n\nUma coisa que eu reparei: ${dor}.\n\n${pitch}\n\nPosso te mostrar em 2 minutinhos como ficaria pra vocês? Sem compromisso 😊`;
}
function esc(v){ return String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function toast(t){ const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(() => el.hidden = true, 2200); }
const today = () => new Date().toLocaleDateString('sv-SE');
function fmt(d){ if (!d) return ''; const [, m, dd] = d.split('-'); return `${dd}/${m}`; }
function safe(u){ return /^https:\/\//i.test(String(u || '')) ? String(u) : ''; }

/* ================= prospecção ================= */
$('fStage').innerHTML = '<option value="">Toda etapa</option>' + STAGES.map(s => `<option>${esc(s)}</option>`).join('');
$('fOffer').innerHTML = '<option value="">Toda oferta</option>' + Object.entries(OFFERS).map(([k,v]) => `<option value="${k}">${esc(v)}</option>`).join('');
$('f_stage').innerHTML = STAGES.map(s => `<option>${esc(s)}</option>`).join('');
$('checks').innerHTML = SIGNALS.map(([k,l]) => `<label><input type="checkbox" id="s_${k}"> <span>${esc(l)}</span></label>`).join('');
['q','fTemp','fStage','fOffer','fSize','fSort'].forEach(id => $(id).addEventListener('input', render));

function render(){
  const fz = $('fSize').value, q = $('q').value.trim().toLowerCase(), ft = $('fTemp').value, fs = $('fStage').value, fo = $('fOffer').value, so = $('fSort').value;
  const all = LEADS.map(l => ({ ...l, _s: score(l.signals || {}), _o: offersFor(l) }));
  const t = today(), open = l => !['Fechou','Não agora'].includes(l.stage);
  const hot = all.filter(l => temp(l._s) === 'hot' && open(l)).length;
  const dueN = all.filter(l => l.next && l.next <= t && open(l)).length;
  const talks = all.filter(l => ['Respondeu','Reunião','Proposta enviada'].includes(l.stage)).length;
  const won = all.filter(l => l.stage === 'Fechou').length;
  $('stats').innerHTML = [[all.length,'empresas na lista'],[hot,'quentes pra abordar'],[dueN,'contatos pra hoje'],[talks + ' · ' + won,'conversas · fechadas']]
    .map(([n,l]) => `<div class="stat"><b>${esc(n)}</b><span>${esc(l)}</span></div>`).join('');
  const L = all.filter(l => (!q || [l.name,l.niche,l.city,l.ig].join(' ').toLowerCase().includes(q)) && (!ft || temp(l._s) === ft) && (!fs || l.stage === fs) && (!fo || l._o.includes(fo)) && (!fz || l.size === fz));
  L.sort(so === 'due' ? (a,b) => (a.next || '9999').localeCompare(b.next || '9999') : so === 'new' ? (a,b) => (b.created || 0) - (a.created || 0) : (a,b) => b._s - a._s);
  $('importBox').hidden = all.length > 0;
  $('list').innerHTML = !all.length
    ? '<div class="empty">Nenhuma empresa ainda. Toque em <b>+ Nova empresa</b>, ou importe os dados do sistema antigo na aba <b>Como funciona</b>.</div>'
    : L.length ? L.map(card).join('') : '<div class="empty">Nada com esses filtros.</div>';
}
function contacts(l){
  const parts = [];
  const ig = String(l.ig || '').trim().replace(/^@/, '');
  if (ig) parts.push(`<a href="https://instagram.com/${encodeURIComponent(ig)}" target="_blank" rel="noopener">@${esc(ig)}</a>`);
  if (l.wa) parts.push(`<span class="tel">${esc(l.wa)}</span>`);
  if (safe(l.site)) parts.push(`<a href="${esc(safe(l.site))}" target="_blank" rel="noopener">site</a>`);
  if (safe(l.src)) parts.push(`<a href="${esc(safe(l.src))}" target="_blank" rel="noopener">fonte</a>`);
  return parts.length ? `<div class="contacts">${parts.join('')}</div>` : '';
}
function card(l){
  const t = temp(l._s), g = SIGNALS.filter(([k]) => (l.signals || {})[k]).map(([,lab]) => lab);
  const late = l.next && l.next <= today() && !['Fechou','Não agora'].includes(l.stage);
  return `<article class="card" data-id="${esc(l.id)}">
    <div class="row between"><span class="name">${esc(l.name)}</span><span class="score ${t}">${tempLabel(t)} · ${l._s}</span></div>
    <div class="meta">${l.size ? `<span class="size">${esc(l.size)}</span> ` : ''}${esc([l.niche, l.city].filter(Boolean).join(' · '))}${l.by === 'claude' ? ' · <span class="found">trazida pelo Claude</span>' : ''}</div>
    ${contacts(l)}
    ${l.why ? `<div class="meta">${esc(l.why)}</div>` : ''}
    <div class="offer">Oferta: <b>${esc(OFFERS[l._o[0]])}</b>${l._o.length > 1 ? ' · também: ' + esc(l._o.slice(1).map(k => OFFERS[k]).join(', ')) : ''}</div>
    ${g.length ? `<div class="gaps">${g.slice(0,4).map(x => `<span class="gap">${esc(x)}</span>`).join('')}</div>` : ''}
    <div class="row between">
      <select class="stage" data-stage="${esc(l.id)}" aria-label="Etapa">${STAGES.map(s => `<option${s === l.stage ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select>
      ${l.next ? `<span class="${late ? 'due' : 'meta'}">${late ? 'Contatar: ' : 'Próximo: '}${fmt(l.next)}</span>` : (l.owner ? `<span class="meta">Quem cuida: <b>${esc(l.owner)}</b></span>` : '')}
    </div>
    <div class="row">
      <button class="btn sm" data-copy="${esc(l.id)}">Copiar mensagem</button>
      <button class="btn ghost sm" data-edit="${esc(l.id)}">Abrir ficha</button>
      ${l.stage === 'Fechou' && !CLIENTS.some(c => c.leadId === l.id) ? `<button class="btn ghost sm" data-toclient="${esc(l.id)}">Virar cliente</button>` : ''}
    </div>
  </article>`;
}

function openForm(l){
  editing = l || null;
  $('formTitle').textContent = l ? l.name : 'Nova empresa';
  $('f_name').value = l?.name || ''; $('f_niche').value = l?.niche || ''; $('f_city').value = l?.city || '';
  $('f_ig').value = l?.ig || ''; $('f_wa').value = l?.wa || ''; $('f_site').value = l?.site || '';
  $('f_owner').value = l?.owner || 'Start'; $('f_size').value = l?.size || ''; $('f_stage').value = l?.stage || 'Encontrada'; $('f_next').value = l?.next || '';
  $('f_praise').value = l?.praise || ''; $('f_notes').value = l?.notes || '';
  for (const [k] of SIGNALS) $('s_' + k).checked = !!(l?.signals || {})[k];
  $('delBtn').hidden = !l; $('delAsk').hidden = true;
  $('sheet').hidden = false; updateLive();
}
function formData(){
  const signals = {}; for (const [k] of SIGNALS) if ($('s_' + k).checked) signals[k] = true;
  return { name: $('f_name').value.trim(), niche: $('f_niche').value.trim(), city: $('f_city').value.trim(), ig: $('f_ig').value.trim(),
    wa: $('f_wa').value.trim(), site: $('f_site').value.trim(), owner: $('f_owner').value, size: $('f_size').value, stage: $('f_stage').value,
    next: $('f_next').value, praise: $('f_praise').value.trim(), notes: $('f_notes').value.trim(), signals };
}
function updateLive(){
  const d = formData(), n = score(d.signals), t = temp(n), o = offers(d.signals);
  const live = $('live'); live.innerHTML = '';
  const head = document.createElement('div'); head.className = 'row between';
  head.innerHTML = `<b>Nota de oportunidade</b><span class="score ${t}">${tempLabel(t)} · ${n}</span>`;
  const off = document.createElement('div'); off.className = 'offer';
  off.innerHTML = `Oferta sugerida: <b>${esc(OFFERS[o[0]])}</b>${o.length > 1 ? ' · também: ' + esc(o.slice(1).map(k => OFFERS[k]).join(', ')) : ''}`;
  const lab = document.createElement('b'); lab.textContent = 'Mensagem pronta';
  const msg = document.createElement('div'); msg.className = 'msg'; msg.textContent = message(d);
  live.append(head, off, lab, msg);
}
$('form').addEventListener('input', updateLive);
$('newBtn').onclick = () => openForm(null);
$('form').addEventListener('submit', async e => {
  e.preventDefault();
  const d = formData(); if (!d.name) return;
  $('saveBtn').disabled = true;
  try {
    const { id, _s, _o, ...rest } = editing || {};
    if (editing) await col.doc(editing.id).set({ ...rest, ...d, created: rest.created || Date.now(), updated: Date.now() });
    else await col.add({ ...d, created: Date.now(), updated: Date.now() });
    $('sheet').hidden = true; toast('Salvo ✓');
  } catch { toast('Não consegui salvar. Tente de novo.'); }
  $('saveBtn').disabled = false;
});
$('delBtn').onclick = () => { $('delAsk').hidden = false; };
$('delYes').onclick = async () => {
  if (!editing) return;
  try { await col.doc(editing.id).delete(); $('sheet').hidden = true; toast('Empresa excluída'); } catch { toast('Não consegui excluir.'); }
};

/* ================= clientes e finanças ================= */
const BRL = n => (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const ym = d => String(d || '').slice(0, 7);
const curYM = () => today().slice(0, 7);
const MONTHS = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const ymLabel = k => { const [y, m] = k.split('-'); return `${MONTHS[+m - 1]}/${y.slice(2)}`; };
const KIND = { mensalidade: 'Mensalidade', projeto: 'Projeto fixo', extra: 'Serviço extra' };
function lastMonths(n){ const out = []; const d = new Date(); d.setDate(1); for (let i = 0; i < n; i++){ out.unshift(d.toLocaleDateString('sv-SE').slice(0,7)); d.setMonth(d.getMonth() - 1); } return out; }
function paidOf(c){ return PAYS.filter(p => p.clientId === c.id && p.status === 'pago').reduce((s,p) => s + (+p.value || 0), 0); }
function monthPaid(c){ return PAYS.some(p => p.clientId === c.id && p.kind === 'mensalidade' && p.status === 'pago' && ym(p.date) === curYM()); }

function renderClients(){
  const act = CLIENTS.filter(c => c.status === 'Ativo');
  const pend = act.filter(c => c.model === 'mensal' && !monthPaid(c)).length;
  $('cstats').innerHTML = [[act.length,'clientes ativos'],[act.filter(c => c.model === 'mensal').length,'na mensalidade'],[act.filter(c => c.model === 'fixo').length,'com projeto fixo'],[pend,'mensalidades a receber este mês']]
    .map(([n,l]) => `<div class="stat"><b>${esc(n)}</b><span>${esc(l)}</span></div>`).join('');
  const ccard = c => {
    const st = c.status !== 'Ativo' ? `<span class="pill off">${esc(c.status)}</span>` : c.model === 'mensal' ? (monthPaid(c) ? '<span class="pill ok">Mês pago</span>' : '<span class="pill wait">Mês a receber</span>') : '<span class="pill ok">Ativo</span>';
    const extras = PAYS.filter(p => p.clientId === c.id && p.kind === 'extra').length;
    return `<article class="card"><div class="row between"><span class="name">${esc(c.name)}</span>${st}</div>
      <div class="meta">${esc([c.product, c.contact].filter(Boolean).join(' · '))}</div>
      <div class="row between"><span class="money"><b>${c.model === 'mensal' ? BRL(c.monthly) + '/mês' : BRL(c.fixed)}</b>${c.model === 'mensal' && c.due ? ` <span class="meta">vence dia ${esc(c.due)}</span>` : ''}</span><span class="meta">recebido: ${BRL(paidOf(c))}${extras ? ` · ${extras} extra${extras > 1 ? 's' : ''}` : ''}</span></div>
      <div class="row">${c.model === 'mensal' ? (c.status === 'Ativo' && !monthPaid(c) ? `<button class="btn sm" data-paymonth="${esc(c.id)}">Recebi a mensalidade de ${ymLabel(curYM())}</button>` : '') : `<button class="btn sm" data-extra="${esc(c.id)}">+ Serviço extra</button>`}
      <button class="btn ghost sm" data-cedit="${esc(c.id)}">Abrir</button></div></article>`;
  };
  const ord = (a,b) => (a.status === 'Ativo' ? 0 : 1) - (b.status === 'Ativo' ? 0 : 1) || String(a.name).localeCompare(String(b.name));
  const M = CLIENTS.filter(c => c.model === 'mensal').sort(ord), F = CLIENTS.filter(c => c.model === 'fixo').sort(ord);
  $('clMensal').innerHTML = M.length ? M.map(ccard).join('') : '<div class="empty">Nenhum cliente na mensalidade ainda. Quando fechar um site ou app alugado, toque em <b>+ Novo cliente</b> (ou em <b>Virar cliente</b> na Prospecção).</div>';
  $('clFixo').innerHTML = F.length ? F.map(ccard).join('') : '<div class="empty">Nenhum projeto fixo ainda. Depois de entregue, cada atualização ou serviço novo vira um <b>serviço extra</b> no cliente.</div>';
}

function renderFin(){
  const paid = PAYS.filter(p => p.status === 'pago'), cm = curYM();
  const mrr = CLIENTS.filter(c => c.status === 'Ativo' && c.model === 'mensal').reduce((s,c) => s + (+c.monthly || 0), 0);
  const month = paid.filter(p => ym(p.date) === cm).reduce((s,p) => s + (+p.value || 0), 0);
  const open = PAYS.filter(p => p.status === 'aberto').reduce((s,p) => s + (+p.value || 0), 0)
    + CLIENTS.filter(c => c.status === 'Ativo' && c.model === 'mensal' && !monthPaid(c)).reduce((s,c) => s + (+c.monthly || 0), 0);
  const total = paid.reduce((s,p) => s + (+p.value || 0), 0);
  $('fstats').innerHTML = [[BRL(mrr),'receita fixa por mês (mensalidades ativas)'],[BRL(month),'recebido em ' + ymLabel(cm)],[BRL(open),'a receber'],[BRL(total),'recebido desde o início']]
    .map(([n,l]) => `<div class="stat"><b class="money" style="font-size:22px">${esc(n)}</b><span>${esc(l)}</span></div>`).join('');
  const ms = lastMonths(6), sums = ms.map(k => { const o = { mensalidade: 0, projeto: 0, extra: 0 }; paid.filter(p => ym(p.date) === k).forEach(p => o[p.kind] = (o[p.kind] || 0) + (+p.value || 0)); return o; });
  const max = Math.max(1, ...sums.map(o => o.mensalidade + o.projeto + o.extra));
  $('fbars').innerHTML = ms.map((k,i) => { const o = sums[i], t = o.mensalidade + o.projeto + o.extra, w = v => (v / max * 100).toFixed(1) + '%';
    return `<div class="bar"><span>${ymLabel(k)}</span><div class="track" title="${esc(BRL(t))}"><span class="f1" style="width:${w(o.mensalidade)}"></span><span class="f2" style="width:${w(o.projeto)}"></span><span class="f3" style="width:${w(o.extra)}"></span></div><span class="v">${BRL(t)}</span></div>`; }).join('');
  const sel = $('fMonth'), keep = sel.value || cm;
  sel.innerHTML = '<option value="">Todos os meses</option>' + lastMonths(12).reverse().map(k => `<option value="${k}">${ymLabel(k)}</option>`).join(''); sel.value = keep;
  const L = PAYS.filter(p => !sel.value || ym(p.date) === sel.value).sort((a,b) => String(b.date).localeCompare(String(a.date)));
  $('ftable').innerHTML = L.length ? L.map(p => `<tr><td>${esc(fmt(p.date))}</td><td>${esc(p.clientName || '')}</td><td>${esc(KIND[p.kind] || '')}</td><td>${esc(p.desc || '')}</td><td class="num">${BRL(p.value)}</td><td>${p.status === 'pago' ? '<span class="pill ok">Recebido</span>' : `<button class="btn ghost sm" data-markpaid="${esc(p.id)}">Marcar recebido</button>`}</td><td><button class="btn ghost sm" data-pedit="${esc(p.id)}">Editar</button></td></tr>`).join('')
    : '<tr><td colspan="7" class="meta">Nenhum lançamento nesse mês.</td></tr>';
}
$('fMonth').addEventListener('input', renderFin);

function openClient(c, fromLead){
  cEditing = c || null;
  $('cTitle').textContent = c ? c.name : 'Novo cliente';
  $('c_name').value = c?.name || fromLead?.name || ''; $('c_product').value = c?.product || 'Site'; $('c_model').value = c?.model || 'mensal';
  $('c_monthly').value = c?.monthly ?? ''; $('c_due').value = c?.due ?? ''; $('c_fixed').value = c?.fixed ?? '';
  $('c_start').value = c?.start || today(); $('c_status').value = c?.status || 'Ativo';
  $('c_contact').value = c?.contact || [fromLead?.wa, fromLead?.ig].filter(Boolean).join(' · ') || ''; $('c_notes').value = c?.notes || '';
  $('c_paid').checked = false; $('csheet').dataset.lead = fromLead?.id || '';
  $('cDel').hidden = !c; $('cDelAsk').hidden = true; syncModel(); $('csheet').hidden = false;
}
function syncModel(){ const m = $('c_model').value === 'mensal'; $('c_monthlyF').hidden = !m; $('c_dueF').hidden = !m; $('c_fixedF').hidden = m; $('c_paidW').hidden = m || !!cEditing; }
$('c_model').addEventListener('input', syncModel);
$('cform').addEventListener('submit', async e => {
  e.preventDefault();
  const d = { name: $('c_name').value.trim(), product: $('c_product').value, model: $('c_model').value, monthly: +$('c_monthly').value || 0, due: +$('c_due').value || null,
    fixed: +$('c_fixed').value || 0, start: $('c_start').value, status: $('c_status').value, contact: $('c_contact').value.trim(), notes: $('c_notes').value.trim(), updated: Date.now() };
  if (!d.name) return;
  try {
    if (cEditing) { const { id, ...rest } = cEditing; await ccol.doc(id).set({ ...rest, ...d }); }
    else {
      const ref = await ccol.add({ ...d, leadId: $('csheet').dataset.lead || '', created: Date.now() });
      if (d.model === 'fixo' && d.fixed > 0) await pcol.add({ clientId: ref.id, clientName: d.name, kind: 'projeto', desc: 'Projeto: ' + d.product, value: d.fixed, date: d.start || today(), status: $('c_paid').checked ? 'pago' : 'aberto', created: Date.now() });
    }
    $('csheet').hidden = true; toast('Cliente salvo ✓');
  } catch { toast('Não consegui salvar o cliente.'); }
});
$('cDel').onclick = () => { $('cDelAsk').hidden = false; };
$('cDelYes').onclick = async () => { try { await ccol.doc(cEditing.id).delete(); $('csheet').hidden = true; toast('Cliente excluído'); } catch { toast('Não consegui excluir.'); } };

function openPay(p, preset){
  pEditing = p || null; const v = p || preset || {};
  $('pTitle').textContent = p ? 'Editar lançamento' : 'Novo lançamento';
  $('p_client').innerHTML = '<option value="">Sem cliente</option>' + CLIENTS.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
  $('p_client').value = v.clientId || ''; $('p_kind').value = v.kind || 'extra'; $('p_value').value = v.value ?? ''; $('p_date').value = v.date || today();
  $('p_status').value = v.status || 'pago'; $('p_desc').value = v.desc || ''; $('pDel').hidden = !p; $('pDelAsk').hidden = true; $('psheet').hidden = false;
}
$('pform').addEventListener('submit', async e => {
  e.preventDefault();
  const cid = $('p_client').value, c = CLIENTS.find(x => x.id === cid);
  const d = { clientId: cid, clientName: c ? c.name : '', kind: $('p_kind').value, value: +$('p_value').value || 0, date: $('p_date').value, status: $('p_status').value, desc: $('p_desc').value.trim(), updated: Date.now() };
  try {
    if (pEditing) { const { id, ...rest } = pEditing; await pcol.doc(id).set({ ...rest, ...d }); }
    else await pcol.add({ ...d, created: Date.now() });
    $('psheet').hidden = true; toast('Lançamento salvo ✓');
  } catch { toast('Não consegui salvar.'); }
});
$('pDel').onclick = () => { $('pDelAsk').hidden = false; };
$('pDelYes').onclick = async () => { try { await pcol.doc(pEditing.id).delete(); $('psheet').hidden = true; toast('Lançamento excluído'); } catch { toast('Não consegui excluir.'); } };
$('newClient').onclick = () => openClient(null);
$('newPay').onclick = () => openPay(null);

/* ================= cliques gerais ================= */
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-copy],[data-edit],[data-close],[data-toclient],[data-cedit],[data-paymonth],[data-extra],[data-pedit],[data-markpaid]'); if (!t) return;
  const d = t.dataset;
  if (d.copy) {
    const l = LEADS.find(x => x.id === d.copy); if (!l) return;
    try { await navigator.clipboard.writeText(message(l)); toast('Mensagem copiada'); }
    catch { openForm(l); toast('Selecione a mensagem na ficha pra copiar'); }
  }
  if (d.edit) openForm(LEADS.find(x => x.id === d.edit));
  if (d.close) $(d.close).hidden = true;
  if (d.toclient) openClient(null, LEADS.find(x => x.id === d.toclient));
  if (d.cedit) openClient(CLIENTS.find(x => x.id === d.cedit));
  if (d.extra) { const c = CLIENTS.find(x => x.id === d.extra); openPay(null, { clientId: c.id, kind: 'extra', status: 'aberto' }); }
  if (d.pedit) openPay(PAYS.find(x => x.id === d.pedit));
  if (d.paymonth) { const c = CLIENTS.find(x => x.id === d.paymonth); t.disabled = true;
    try { await pcol.add({ clientId: c.id, clientName: c.name, kind: 'mensalidade', desc: 'Mensalidade ' + ymLabel(curYM()), value: +c.monthly || 0, date: today(), status: 'pago', created: Date.now() }); toast('Mensalidade registrada ✓'); } catch { t.disabled = false; toast('Não consegui registrar.'); } }
  if (d.markpaid) { try { await pcol.doc(d.markpaid).update({ status: 'pago', date: today(), updated: Date.now() }); toast('Marcado como recebido ✓'); } catch { toast('Não consegui marcar.'); } }
});
document.addEventListener('change', async e => {
  const s = e.target.closest('[data-stage]'); if (!s) return;
  try { await col.doc(s.dataset.stage).update({ stage: s.value, updated: Date.now() }); toast('Etapa: ' + s.value); } catch { toast('Não consegui mudar a etapa.'); render(); }
});
['sheet','csheet','psheet'].forEach(id => $(id).addEventListener('click', e => { if (e.target === $(id)) $(id).hidden = true; }));
document.addEventListener('keydown', e => { if (e.key === 'Escape') ['sheet','csheet','psheet'].forEach(id => $(id).hidden = true); });

/* ================= abas ================= */
const TABS = ['prospeccao','clientes','financas','ajuda'];
function showTab(){
  const h = location.hash.slice(1), cur = TABS.includes(h) ? h : 'prospeccao';
  TABS.forEach(k => { $('v-' + k).hidden = k !== cur; document.querySelector(`[data-tab="${k}"]`).setAttribute('aria-selected', String(k === cur)); });
}
document.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { location.hash = b.dataset.tab; showTab(); }));
window.addEventListener('hashchange', showTab); showTab();

/* ================= importar do sistema antigo ================= */
$('importBtn').onclick = async () => {
  let parsed;
  try { parsed = JSON.parse($('importText').value); } catch { $('importStatus').textContent = 'Texto inválido. Copie de novo no sistema antigo.'; return; }
  $('importBtn').disabled = true; $('importStatus').textContent = 'Importando…';
  try {
    for (const name of ['leads','clientes','pagamentos']) {
      const rows = (parsed[name] || []).map(({ id, ...data }) => ({ id, data, updated_at: new Date().toISOString() }));
      if (rows.length) await db.collection(name).bulkUpsert(rows);
    }
    $('importStatus').textContent = 'Pronto ✓'; $('importText').value = '';
  } catch { $('importStatus').textContent = 'Não consegui importar. Tente de novo.'; }
  $('importBtn').disabled = false;
};

/* ================= instalar (PWA) ================= */
let deferred = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; });
$('installBtn').onclick = async () => {
  if (deferred) { deferred.prompt(); await deferred.userChoice; deferred = null; return; }
  $('installBox').hidden = !$('installBox').hidden;
};
if (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone) $('installBtn').hidden = true;
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

/* ================= login ================= */
let started = false;
function startData(){
  if (started) return; started = true;
  col = db.collection('leads'); ccol = db.collection('clientes'); pcol = db.collection('pagamentos');
  col.onSnapshot(snap => {
    LEADS = snap.docs.map(d => ({ id: d.id, ...(d.data() || {}) }));
    $('status').textContent = LEADS.length ? `${LEADS.length} ${LEADS.length === 1 ? 'empresa' : 'empresas'} · atualiza sozinho pras duas` : '';
    render();
  }, () => { $('status').textContent = 'Não consegui carregar. Confira a internet e recarregue.'; });
  ccol.onSnapshot(s => { CLIENTS = s.docs.map(d => ({ id: d.id, ...(d.data() || {}) })); render(); renderClients(); renderFin(); });
  pcol.onSnapshot(s => { PAYS = s.docs.map(d => ({ id: d.id, ...(d.data() || {}) })); renderClients(); renderFin(); });
}
function showApp(on){ $('appView').hidden = !on; $('loginView').hidden = on; if (on) startData(); }

$('loginView').addEventListener('submit', async e => {
  e.preventDefault();
  $('l_btn').disabled = true; $('l_status').textContent = 'Entrando…';
  const { error } = await supabase.auth.signInWithPassword({ email: $('l_email').value.trim(), password: $('l_pass').value });
  $('l_btn').disabled = false;
  $('l_status').textContent = error ? 'E-mail ou senha incorretos.' : '';
});
$('logoutBtn').onclick = async () => { await supabase.auth.signOut(); location.reload(); };

supabase.auth.onAuthStateChange((_ev, session) => showApp(!!session));
supabase.auth.getSession().then(({ data }) => showApp(!!data.session));
