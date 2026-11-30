import { db, supabase } from './db.js';

const $ = id => document.getElementById(id);

/* ================= regras de prospecção ================= */
const SIGNALS = [
  ['noSite', 'Não tem site', 30],
  ['oldSite', 'Site antigo ou ruim no celular', 18],
  ['dmSales', 'Vende ou agenda na mão pelo WhatsApp/direct', 15],
  ['products', 'Vende produtos', 8],
  ['team', 'Tem equipe, filiais ou estoque', 12],
  ['recurring', 'Clientes voltam sempre', 8],
  ['active', 'Posta com frequência', 10],
  ['reviews', 'Muitas avaliações / anos de mercado', 9],
];
/* os 5 serviços da Start: cada empresa fica em 1 serviço principal */
const SERVICES = {
  site: {
    name: 'Site', long: 'Site profissional', icon: '🌐',
    pitch: 'um site profissional, rápido no celular, que aparece no Google e leva o cliente direto pro WhatsApp',
    items: ['Site com as páginas: início, sobre, serviços/produtos e contato', 'Layout no celular e no computador, com a identidade da empresa', 'Botão de WhatsApp e mapa com o endereço', 'Configuração pra aparecer no Google (SEO básico)', 'Domínio próprio (www.suaempresa.com.br) e hospedagem', 'Ajustes de texto e fotos incluídos no primeiro mês'],
    gains: ['Quem pesquisa no Google encontra a empresa', 'Passa mais confiança do que só o Instagram', 'Mais contatos chegando prontos no WhatsApp'],
    days: 10,
  },
  catalogo: {
    name: 'Catálogo', long: 'Catálogo online', icon: '🛍️',
    pitch: 'um catálogo online com fotos e preços, em que o cliente escolhe os produtos e o pedido chega pronto no WhatsApp',
    items: ['Catálogo com fotos, descrições, preços e categorias', 'Carrinho que envia o pedido completo no WhatsApp', 'Link próprio pra colocar na bio do Instagram', 'Painel simples pra trocar preços e produtos', 'Funciona no celular e no computador'],
    gains: ['Menos tempo respondendo "quanto custa?" no direct', 'Pedidos chegam completos, sem erro', 'Vende mesmo fora do horário'],
    days: 10,
  },
  app: {
    name: 'Aplicativo', long: 'Aplicativo da empresa', icon: '📱',
    pitch: 'um aplicativo da empresa, instalado no celular do cliente, pra agendar, comprar e receber novidades',
    items: ['App instalável no celular (Android e iPhone), com o ícone da empresa', 'Agendamento ou pedidos online', 'Avisos e lembretes no celular do cliente', 'Área do cliente com histórico', 'Painel pra empresa acompanhar tudo'],
    gains: ['Cliente agenda ou compra sozinho, sem esperar resposta', 'Menos faltas com os lembretes', 'A marca fica na tela do celular do cliente'],
    days: 25,
  },
  gestao: {
    name: 'Gestão', long: 'Sistema de gestão', icon: '📊',
    pitch: 'um sistema de gestão no celular e no computador, com estoque, equipe e vendas num lugar só',
    items: ['Controle de estoque com aviso de produto acabando', 'Cadastro da equipe, horários e comissões', 'Registro de vendas e relatório do mês', 'Acesso no celular e no computador, com login por pessoa', 'Treinamento da equipe na entrega'],
    gains: ['Fim das planilhas e cadernos', 'Sabe na hora quanto vendeu e o que falta', 'Menos erro e menos perda de estoque'],
    days: 30,
  },
  auto: {
    name: 'Automação', long: 'Automação de atendimento', icon: '🤖',
    pitch: 'uma automação de atendimento que responde as dúvidas comuns e organiza os pedidos sozinha',
    items: ['Respostas automáticas para as perguntas mais comuns', 'Cardápio ou lista de serviços enviada na hora', 'Encaminhamento pra uma pessoa quando precisa', 'Organização dos pedidos e contatos'],
    gains: ['Atende na hora, até de madrugada', 'Libera tempo da equipe', 'Nenhum cliente fica sem resposta'],
    days: 15,
  },
};
const SVC_KEYS = Object.keys(SERVICES);
/* etapas simples; as antigas são convertidas na leitura */
const STAGES = ['A abordar', 'Abordada', 'Em conversa', 'Proposta enviada', 'Fechou', 'Não agora'];
const STAGE_MAP = { 'Encontrada': 'A abordar', 'Qualificada': 'A abordar', 'Respondeu': 'Em conversa', 'Reunião': 'Em conversa' };
const stageOf = l => STAGE_MAP[l.stage] || (STAGES.includes(l.stage) ? l.stage : 'A abordar');
let LEADS = [], CLIENTS = [], PAYS = [];
let col = null, ccol = null, pcol = null, editing = null, cEditing = null, pEditing = null, propLead = null;
let SVC = 'todos', STG = 'abordar';

function score(s){ let n = 0; for (const [k,,w] of SIGNALS) if (s[k]) n += w; if (s.noSite && s.oldSite) n -= 18; return Math.max(0, Math.min(100, n)); }
function temp(n){ return n >= 55 ? 'hot' : n >= 30 ? 'warm' : 'cold'; }
function tempLabel(t){ return t === 'hot' ? '🔥 Quente' : t === 'warm' ? 'Morna' : 'Fria'; }
function suggest(s, size){
  if (s.products && s.dmSales) return 'catalogo';
  if (s.noSite || s.oldSite) return 'site';
  if (s.team || size === 'Grande') return 'gestao';
  if (s.recurring) return 'app';
  if (s.dmSales) return 'auto';
  return 'site';
}
const svcOf = l => SERVICES[l.service] ? l.service : suggest(l.signals || {}, l.size);
function why(s){
  const w = [];
  if (s.noSite) w.push('quem pesquisa a empresa no Google não encontra um site');
  if (s.oldSite) w.push('o site atual não funciona bem no celular');
  if (s.dmSales) w.push('os pedidos e agendamentos são feitos um a um no WhatsApp/direct');
  if (s.products) w.push('os produtos não têm uma vitrine online com preços');
  if (s.team) w.push('estoque e equipe são controlados na mão');
  if (s.recurring) w.push('os clientes que voltam sempre não têm um jeito fácil de agendar ou comprar');
  return w;
}
function message(l){
  const s = l.signals || {}, S = SERVICES[svcOf(l)], first = (l.name || '').trim();
  const elogio = l.praise ? `vi o trabalho de vocês e ${l.praise.charAt(0).toLowerCase() + l.praise.slice(1).replace(/\.$/, '')}! ` : 'vi o trabalho de vocês e curti muito! ';
  const dor = why(s)[0] || 'dá pra vender mais com uma presença digital mais forte';
  return `Oi, ${first ? 'pessoal da ' + first : 'tudo bem'}! Aqui é da Start, agência de marketing e tecnologia. ${elogio}\n\nReparei que ${dor}.\n\nA gente cria ${S.pitch}.\n\nPosso te mandar uma proposta rapidinha, sem compromisso? 😊`;
}
function esc(v){ return String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function toast(t){ const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(() => el.hidden = true, 2200); }
const today = () => new Date().toLocaleDateString('sv-SE');
function fmt(d){ if (!d) return ''; const [, m, dd] = d.split('-'); return `${dd}/${m}`; }
function safe(u){ return /^https:\/\//i.test(String(u || '')) ? String(u) : ''; }
const BRL = n => (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
function waLink(l, text){
  let d = String(l.wa || '').replace(/\D/g, ''); if (!d) return '';
  if (d.length >= 10 && d.length <= 11) d = '55' + d;
  return `https://wa.me/${d}${text ? '?text=' + encodeURIComponent(text) : ''}`;
}

/* ================= prospecção ================= */
$('f_stage').innerHTML = STAGES.map(s => `<option>${esc(s)}</option>`).join('');
$('f_service').innerHTML = SVC_KEYS.map(k => `<option value="${k}">${SERVICES[k].icon} ${esc(SERVICES[k].long)}</option>`).join('');
$('checks').innerHTML = SIGNALS.map(([k,l]) => `<label><input type="checkbox" id="s_${k}"> <span>${esc(l)}</span></label>`).join('');
['q','fTemp','fSize','fSort'].forEach(id => $(id).addEventListener('input', render));
const STG_GROUPS = { abordar: ['A abordar'], conversa: ['Abordada', 'Em conversa'], proposta: ['Proposta enviada'], fechou: ['Fechou'], pausa: ['Não agora'] };
const STG_LABEL = { abordar: 'A abordar', conversa: 'Em conversa', proposta: 'Proposta enviada', fechou: 'Fechadas', pausa: 'Não agora' };

function render(){
  const fz = $('fSize').value, q = $('q').value.trim().toLowerCase(), ft = $('fTemp').value, so = $('fSort').value;
  const all = LEADS.map(l => ({ ...l, stage: stageOf(l), _s: score(l.signals || {}), _v: svcOf(l) }));
  const inSvc = all.filter(l => SVC === 'todos' || l._v === SVC);
  $('svcTabs').innerHTML = [['todos', '✨', 'Todos'], ...SVC_KEYS.map(k => [k, SERVICES[k].icon, SERVICES[k].name])]
    .map(([k, i, n]) => `<button type="button" class="chip${SVC === k ? ' on' : ''}" data-svc="${k}">${i} ${esc(n)} <span>${k === 'todos' ? all.length : all.filter(l => l._v === k).length}</span></button>`).join('');
  $('stgTabs').innerHTML = Object.keys(STG_GROUPS)
    .map(k => `<button type="button" class="stg${STG === k ? ' on' : ''}" data-stg="${k}">${esc(STG_LABEL[k])} <b>${inSvc.filter(l => STG_GROUPS[k].includes(l.stage)).length}</b></button>`).join('');
  const L = inSvc.filter(l => STG_GROUPS[STG].includes(l.stage) && (!q || [l.name,l.niche,l.city,l.ig].join(' ').toLowerCase().includes(q)) && (!ft || temp(l._s) === ft) && (!fz || l.size === fz));
  L.sort(so === 'due' ? (a,b) => (a.next || '9999').localeCompare(b.next || '9999') : so === 'new' ? (a,b) => (b.created || 0) - (a.created || 0) : (a,b) => b._s - a._s);
  $('list').innerHTML = !all.length
    ? '<div class="empty">Nenhuma empresa ainda. Toque em <b>+ Nova empresa</b>.</div>'
    : L.length ? L.map(card).join('') : `<div class="empty">Nenhuma empresa em <b>${esc(STG_LABEL[STG])}</b>${SVC !== 'todos' ? ` no serviço <b>${esc(SERVICES[SVC].long)}</b>` : ''}.</div>`;
}
function card(l){
  const t = temp(l._s), S = SERVICES[l._v];
  const ig = String(l.ig || '').trim().replace(/^@/, '');
  const wa = waLink(l, message(l));
  const late = l.next && l.next <= today() && !['Fechou','Não agora'].includes(l.stage);
  return `<article class="card" data-id="${esc(l.id)}">
    <div class="row between"><span class="name">${esc(l.name)}</span><span class="score ${t}">${tempLabel(t)}</span></div>
    <div class="meta">${esc([l.niche, l.city, l.size].filter(Boolean).join(' · '))}</div>
    <div class="offer">${S.icon} <b>${esc(S.long)}</b>${l.why ? ` · ${esc(l.why)}` : ''}</div>
    <div class="row">
      ${wa ? `<a class="btn sm wa" href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}
      ${ig ? `<a class="btn ghost sm" href="https://instagram.com/${encodeURIComponent(ig)}" target="_blank" rel="noopener">Instagram</a>` : ''}
      <button class="btn ghost sm" data-copy="${esc(l.id)}">Copiar mensagem</button>
    </div>
    <div class="row between">
      <select class="stage" data-stage="${esc(l.id)}" aria-label="Etapa">${STAGES.map(s => `<option${s === l.stage ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select>
      ${l.next ? `<span class="${late ? 'due' : 'meta'}">${late ? 'Retornar: ' : 'Retorno: '}${fmt(l.next)}</span>` : ''}
    </div>
    <div class="row">
      ${pv(l).status === 'pronta' ? `<button class="btn sm" data-pvcopy="${esc(l.id)}">✅ Copiar link da prévia</button>` : pv(l).status === 'pedida' ? '<span class="pill wait">⏳ Prévia pedida</span>' : `<button class="btn sm" data-pvask="${esc(l.id)}">✨ Pedir prévia</button>`}
      <button class="btn ghost sm" data-prop="${esc(l.id)}">📄 ${l.proposal ? 'Ver proposta' : 'Proposta'}</button>
      ${mkButton(l)}
      <button class="btn ghost sm" data-brief="${esc(l.id)}">📝 Briefing${briefCount(l) ? ' ✓' : ''}</button>
      <button class="btn ghost sm" data-edit="${esc(l.id)}">Ficha</button>
      ${l.stage === 'Fechou' && !CLIENTS.some(c => c.leadId === l.id) ? `<button class="btn ghost sm" data-toclient="${esc(l.id)}">Virar cliente</button>` : ''}
    </div>
  </article>`;
}
document.addEventListener('click', e => {
  const s = e.target.closest('[data-svc],[data-stg]'); if (!s) return;
  if (s.dataset.svc) SVC = s.dataset.svc; else STG = s.dataset.stg;
  render();
});

function openForm(l){
  editing = l || null;
  $('formTitle').textContent = l ? l.name : 'Nova empresa';
  $('f_name').value = l?.name || ''; $('f_niche').value = l?.niche || ''; $('f_city').value = l?.city || '';
  $('f_ig').value = l?.ig || ''; $('f_wa').value = l?.wa || ''; $('f_site').value = l?.site || '';
  $('f_size').value = l?.size || ''; $('f_stage').value = l ? stageOf(l) : 'A abordar'; $('f_next').value = l?.next || '';
  $('f_service').value = l ? svcOf(l) : (SVC !== 'todos' ? SVC : 'site');
  const idt = l?.identidade || {};
  $('f_idLogo').value = idt.logo || ''; $('f_idCores').value = (idt.cores || []).join(', '); $('f_idFontes').value = idt.fontes || '';
  $('f_idEstilo').value = idt.estilo || ''; $('f_idFotos').value = (idt.fotos || []).join('\n'); $('f_idOnde').value = idt.onde || '';
  $('idbox').open = false; drawSwatches();
  $('f_marca').innerHTML = l ? fichaBrand(l) : '<span class="meta">Salve a empresa pra puxar o briefing da marca.</span>';
  $('f_why').value = l?.why || ''; $('f_praise').value = l?.praise || ''; $('f_notes').value = l?.notes || '';
  for (const [k] of SIGNALS) $('s_' + k).checked = !!(l?.signals || {})[k];
  $('delBtn').hidden = !l; $('delAsk').hidden = true;
  $('sheet').hidden = false; updateLive();
}
function formData(){
  const signals = {}; for (const [k] of SIGNALS) if ($('s_' + k).checked) signals[k] = true;
  return { name: $('f_name').value.trim(), niche: $('f_niche').value.trim(), city: $('f_city').value.trim(), ig: $('f_ig').value.trim(),
    wa: $('f_wa').value.trim(), site: $('f_site').value.trim(), size: $('f_size').value, stage: $('f_stage').value, service: $('f_service').value,
    next: $('f_next').value, why: $('f_why').value.trim(), praise: $('f_praise').value.trim(), notes: $('f_notes').value.trim(), signals,
    identidade: idFromForm() };
}
/* identidade visual: logo, cores, fontes, estilo e fotos da marca, pra prévia sair com a cara do cliente */
const HEX = /#[0-9a-f]{3}(?:[0-9a-f]{3})?\b/gi;
function idFromForm(){
  const old = editing?.identidade || {};
  const cores = ($('f_idCores').value.match(HEX) || []).map(c => c.toUpperCase());
  const fotos = $('f_idFotos').value.split(/\s+/).filter(u => /^https:\/\//.test(u));
  const logo = $('f_idLogo').value.trim();
  return { ...old, logo: /^https:\/\//.test(logo) ? logo : '', cores, fontes: $('f_idFontes').value.trim(), estilo: $('f_idEstilo').value.trim(), fotos, onde: $('f_idOnde').value.trim() };
}
function hasId(l){ const i = l.identidade || {}; return !!(i.logo || (i.cores || []).length); }
function swatchHTML(cores){ return (cores || []).filter(c => /^#[0-9A-Fa-f]{3,6}$/.test(c)).map(c => `<span class="sw" title="${c}" style="background:${c}"></span>`).join(''); }
function drawSwatches(){
  const c = ($('f_idCores').value.match(HEX) || []);
  $('idSw').innerHTML = swatchHTML(c);
  $('idStatus').textContent = ($('f_idLogo').value.trim() || c.length) ? '✓ preenchida' : '· falta';
}
$('f_idCores').addEventListener('input', drawSwatches); $('f_idLogo').addEventListener('input', drawSwatches);
function updateLive(){
  const d = formData(), n = score(d.signals), t = temp(n);
  const live = $('live'); live.innerHTML = '';
  const head = document.createElement('div'); head.className = 'row between';
  head.innerHTML = `<b>Oportunidade</b><span class="score ${t}">${tempLabel(t)} · ${n}</span>`;
  const lab = document.createElement('b'); lab.textContent = 'Mensagem de abordagem';
  const msg = document.createElement('div'); msg.className = 'msg'; msg.textContent = message(d);
  live.append(head, lab, msg);
}
$('form').addEventListener('input', updateLive);
$('newBtn').onclick = () => openForm(null);
$('form').addEventListener('submit', async e => {
  e.preventDefault();
  const d = formData(); if (!d.name) return;
  $('saveBtn').disabled = true;
  try {
    const { id, _s, _v, owner, ...rest } = editing || {};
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

/* ================= prévias =================
   A Start pede a prévia no cartão → a empresa vai pra aba Prévias (Pra fazer).
   A Naomi + Claude fazem a prévia e colam o link → fica Pronta, com link e mensagem pra copiar. */
const pv = l => l.preview || {};
function previewMsg(l){
  const S = SERVICES[svcOf(l)], u = pv(l).url || '';
  return `Oi${l.name ? ', pessoal da ' + l.name : ''}! Aqui é da Start. Como combinamos, aqui está a prévia de como pode ficar o ${S.long.toLowerCase()} de vocês: ${u}\n\nÉ só abrir no celular. Qualquer ajuste, me fala que a gente adapta!`;
}
async function setPreview(l, patch){
  try { await col.doc(l.id).update({ preview: { ...pv(l), ...patch }, updated: Date.now() }); return true; }
  catch { toast('Não consegui salvar.'); return false; }
}
function renderPreviews(){
  const all = LEADS.map(l => ({ ...l, stage: stageOf(l), _s: score(l.signals || {}), _v: svcOf(l) }));
  const todo = all.filter(l => pv(l).status === 'pedida').sort((a, b) => (pv(a).requestedAt || 0) - (pv(b).requestedAt || 0));
  const done = all.filter(l => pv(l).status === 'pronta').sort((a, b) => (pv(b).readyAt || 0) - (pv(a).readyAt || 0));
  const badge = $('pvBadge'); if (badge) { badge.textContent = todo.length || ''; badge.hidden = !todo.length; }
  const b = l => l.briefing || {};
  const det = l => {
    const S = SERVICES[l._v], ig = String(l.ig || '').trim().replace(/^@/, '');
    const rows = [['Serviço', `${S.icon} ${S.long}`], ['Nicho', l.niche], ['Cidade', l.city], ['Porte', l.size], ['O que falta', l.why], ['Elogio', l.praise], ['Instagram', ig ? '@' + ig : ''], ['WhatsApp', l.wa], ['Site atual', l.site], ['Cores e logo', b(l).logo], ['O que vende', b(l).oque], ['Diferencial', b(l).dif], ['Referências', b(l).refs], ['Obs. pra prévia', pv(l).note]].filter(r => r[1]);
    const i = l.identidade || {};
    const idBox = hasId(l)
      ? `<div class="pvid">${i.logo ? `<img src="${esc(i.logo)}" alt="Logo" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}<div class="swatches">${swatchHTML(i.cores)}</div><span>${esc([(i.cores || []).join(' '), i.fontes, i.estilo].filter(Boolean).join(' · '))}</span>${(i.fotos || []).length ? `<small>📷 ${i.fotos.length} foto(s) separada(s)${i.onde ? ' · de ' + esc(i.onde) : ''}</small>` : (i.onde ? `<small>De ${esc(i.onde)}</small>` : '')}</div>`
      : `<div class="pvid miss">🎨 Ainda sem identidade visual. O Claude puxa do site e do Instagram antes de fazer a prévia.</div>`;
    return idBox + `<div class="pvdet">${rows.map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>`;
  };
  $('pvTodo').innerHTML = todo.length ? todo.map(l => `<article class="card">
      <div class="row between"><span class="name">${esc(l.name)}</span><span class="pill wait">⏳ Pra fazer</span></div>
      <div class="meta">Pedida em ${esc(new Date(pv(l).requestedAt || Date.now()).toLocaleDateString('pt-BR'))}</div>
      ${det(l)}
      <div class="field"><label>Link da prévia</label><input data-pvurl="${esc(l.id)}" placeholder="https://… (cole aqui quando estiver pronta)" value="${esc(pv(l).url || '')}"></div>
      <div class="row"><button class="btn sm" data-pvready="${esc(l.id)}">✅ Marcar como pronta</button><button class="btn ghost sm" data-pvcancel="${esc(l.id)}">Cancelar pedido</button></div>
    </article>`).join('') : '<div class="empty">Nenhuma prévia pra fazer. Quando a Start for abordar uma empresa, é só tocar em <b>✨ Pedir prévia</b> no cartão dela.</div>';
  $('pvDone').innerHTML = done.length ? done.map(l => {
    const S = SERVICES[l._v], wa = waLink(l, previewMsg(l));
    return `<article class="card">
      <div class="row between"><span class="name">${esc(l.name)}</span><span class="pill ok">✅ Pronta</span></div>
      <div class="meta">${S.icon} ${esc(S.long)} · ${esc([l.niche, l.city].filter(Boolean).join(' · '))}</div>
      <div class="pvlink"><a href="${esc(safe(pv(l).url))}" target="_blank" rel="noopener">${esc(pv(l).url || '')}</a></div>
      <div class="row">
        <button class="btn sm" data-pvcopy="${esc(l.id)}">Copiar link</button>
        <button class="btn ghost sm" data-pvmsg="${esc(l.id)}">Copiar mensagem com o link</button>
        ${wa ? `<a class="btn sm wa" href="${esc(wa)}" target="_blank" rel="noopener">Mandar no WhatsApp</a>` : ''}
      </div>
      <div class="row"><button class="btn ghost sm" data-prop="${esc(l.id)}">📄 Proposta</button><button class="btn ghost sm" data-pvredo="${esc(l.id)}">Pedir ajuste</button></div>
    </article>`; }).join('') : '<div class="empty">As prévias prontas aparecem aqui, com o link pra copiar e mandar pro cliente.</div>';
}
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-pvask],[data-pvready],[data-pvcancel],[data-pvcopy],[data-pvmsg],[data-pvredo]'); if (!t) return;
  const id = t.dataset.pvask || t.dataset.pvready || t.dataset.pvcancel || t.dataset.pvcopy || t.dataset.pvmsg || t.dataset.pvredo;
  const l = LEADS.find(x => x.id === id); if (!l) return;
  if (t.dataset.pvask !== undefined && t.hasAttribute('data-pvask')) {
    const note = prompt('Algum detalhe pra prévia? (opcional)\nEx.: destacar os bolos de pote, usar o rosa do logo', pv(l).note || '');
    if (note === null) return;
    if (await setPreview(l, { status: 'pedida', requestedAt: Date.now(), note: note.trim() })) {
      if (!mk(l).status || mk(l).status === 'erro') await askBrand(l, true);
      toast('Prévia pedida ✓ Está na aba Prévias');
    }
  }
  if (t.hasAttribute('data-pvready')) {
    const inp = document.querySelector(`[data-pvurl="${CSS.escape(id)}"]`), url = (inp && inp.value.trim()) || '';
    if (!/^https:\/\//i.test(url)) { toast('Cole o link da prévia (começa com https://)'); inp && inp.focus(); return; }
    if (await setPreview(l, { status: 'pronta', url, readyAt: Date.now() })) toast('Prévia pronta ✓');
  }
  if (t.hasAttribute('data-pvcancel')) { if (await setPreview(l, { status: '', note: '' })) toast('Pedido cancelado'); }
  if (t.hasAttribute('data-pvredo')) {
    const note = prompt('O que precisa ajustar na prévia?', ''); if (note === null) return;
    if (await setPreview(l, { status: 'pedida', requestedAt: Date.now(), note: note.trim() })) toast('Ajuste pedido ✓');
  }
  if (t.hasAttribute('data-pvcopy')) { try { await navigator.clipboard.writeText(pv(l).url || ''); toast('Link copiado'); } catch { toast('Não consegui copiar'); } }
  if (t.hasAttribute('data-pvmsg')) { try { await navigator.clipboard.writeText(previewMsg(l)); toast('Mensagem com o link copiada'); } catch { toast('Não consegui copiar'); } }
});
document.addEventListener('input', e => {
  const i = e.target.closest && e.target.closest('[data-pvurl]'); if (!i) return;
  clearTimeout(i._t); i._t = setTimeout(() => { const l = LEADS.find(x => x.id === i.dataset.pvurl); if (l && i.value.trim() !== (pv(l).url || '')) col.doc(l.id).update({ preview: { ...pv(l), url: i.value.trim() } }).catch(() => {}); }, 900);
});

/* ================= briefing ================= */
const BRIEF_BASE = [
  ['logo', 'Tem logo e cores da marca? Quais?'],
  ['oque', 'O que vende e pra quem (público)?'],
  ['dif', 'Qual o diferencial? Por que comprar deles e não do concorrente?'],
  ['refs', 'Sites, apps ou perfis que gosta (referências)'],
  ['contatos', 'Contatos que vão aparecer (WhatsApp, Instagram, endereço, horário)'],
  ['fotos', 'Tem fotos boas (produtos, espaço, equipe) ou precisa de fotos?'],
  ['aprova', 'Quem aprova do lado deles e prazo ideal'],
  ['verba', 'Prefere pagar de uma vez ou mensalidade? Quanto pensa em investir?'],
];
const BRIEF_SVC = {
  site: [['paginas', 'Quais páginas (serviços, sobre, depoimentos, perguntas frequentes)?'], ['acao', 'Ação principal do site: chamar no WhatsApp, agendar ou pedir orçamento?'], ['dominio', 'Já tem domínio (www…)? Tem site antigo pra aproveitar algo?']],
  catalogo: [['produtos', 'Lista de produtos: nome, preço, foto e categorias (onde estão?)'], ['variacoes', 'Variações (tamanho, sabor, cor), frete ou retirada, pedido mínimo'], ['qtd', 'Quantos produtos e de quanto em quanto tempo mudam os preços?']],
  app: [['faz', 'O que o cliente faz no app: agendar, comprar, pontos, histórico?'], ['equipe', 'Quantos profissionais/unidades, horários e serviços?'], ['avisos', 'Precisa de pagamento no app? Que avisos quer mandar?']],
  gestao: [['hoje', 'O que controla hoje e como (caderno, planilha)?'], ['usuarios', 'Quantos funcionários vão usar e o que cada um pode ver?'], ['relatorio', 'Que relatório o dono quer ver no fim do mês?']],
  auto: [['perguntas', 'Quais as perguntas que mais recebem no WhatsApp?'], ['horario', 'Horário de atendimento humano'], ['fluxo', 'O que fazer quando o cliente quer falar com uma pessoa?']],
};
let briefLead = null;
function openBrief(l){
  briefLead = l; const k = svcOf(l), b = l.briefing || {};
  $('br_title').textContent = 'Briefing · ' + l.name;
  $('br_svc').textContent = SERVICES[k].icon + ' ' + SERVICES[k].long;
  const q = ([key, label]) => `<div class="field"><label for="br_${key}">${esc(label)}</label><textarea id="br_${key}" data-bk="${key}" rows="2">${esc(b[key] || '')}</textarea></div>`;
  $('br_fields').innerHTML = `<h3 class="brh">Sobre a empresa</h3>${BRIEF_BASE.map(q).join('')}<h3 class="brh">${esc(SERVICES[k].long)}</h3>${(BRIEF_SVC[k] || []).map(q).join('')}`;
  $('brsheet').hidden = false;
}
$('br_save').onclick = async () => {
  if (!briefLead) return;
  const b = {}; $('br_fields').querySelectorAll('[data-bk]').forEach(x => { if (x.value.trim()) b[x.dataset.bk] = x.value.trim(); });
  try { await col.doc(briefLead.id).update({ briefing: b, updated: Date.now() }); $('brsheet').hidden = true; toast('Briefing salvo ✓'); }
  catch { toast('Não consegui salvar o briefing.'); }
};
$('br_copy').onclick = async () => {
  if (!briefLead) return; const k = svcOf(briefLead);
  const t = [`Oi! Pra eu montar a proposta do ${SERVICES[k].long.toLowerCase()} de vocês, me conta rapidinho:`, '', ...[...BRIEF_BASE, ...(BRIEF_SVC[k] || [])].map(([, l], i) => `${i + 1}. ${l}`)].join('\n');
  try { await navigator.clipboard.writeText(t); toast('Perguntas copiadas pra mandar pra empresa'); } catch { toast('Não consegui copiar'); }
};
const briefCount = l => Object.keys(l.briefing || {}).length;


/* ================= briefing da marca (automático) =================
   1. A Start toca em "🔎 Puxar briefing da marca" → o pedido fica salvo na empresa (marca.status = 'pedido').
   2. O robô (Claude) passa toda manhã (ou na hora, quando a Naomi pede), lê os pedidos, pesquisa site, Instagram, iFood, Google…
      e grava o briefing na própria empresa (marca.status = 'pronto') + a identidade visual.
   3. O app atualiza sozinho (tempo real) e a proposta passa a usar o briefing. */
const mk = l => l.marca || {};
function mkButton(l){
  const s = mk(l).status, id = esc(l.id);
  if (s === 'pronto') return `<button class="btn ghost sm" data-mkview="${id}">🔎 Briefing da marca ✓</button>`;
  if (s === 'pedido') return `<button class="btn ghost sm" data-mkview="${id}">⏳ Puxando briefing…</button>`;
  return `<button class="btn ghost sm" data-mkask="${id}">🔎 Puxar briefing da marca</button>`;
}
async function askBrand(l, quiet){
  const marca = { ...mk(l), status: 'pedido', pedidoEm: Date.now(), erro: '' };
  try { await col.doc(l.id).update({ marca, updated: Date.now() }); if (!quiet) toast('Pedido feito ✓ O robô puxa amanhã cedo (ou na hora, se a Naomi pedir ao Claude)'); return true; }
  catch { toast('Não consegui pedir o briefing.'); return false; }
}
const mkList = a => (Array.isArray(a) ? a : String(a || '').split('\n')).map(x => String(x).trim()).filter(Boolean);
function mkHTML(l){
  const m = mk(l), i = l.identidade || {};
  if (m.status === 'pedido') return `<div class="mkwait">⏳ <b>Puxando o briefing…</b> Pedido feito em ${esc(new Date(m.pedidoEm || Date.now()).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }))}. O robô puxa toda manhã, junto com a busca de empresas. Pra ter na hora, a Naomi pede ao Claude: <i>“puxa os briefings da marca pedidos”</i>. O resultado aparece aqui sozinho.</div>`;
  if (m.status === 'erro') return `<div class="mkwait miss">⚠️ Não deu pra puxar: ${esc(m.erro || 'não achei informações públicas')}. Dá pra preencher à mão na ficha e no 📝 Briefing.</div>`;
  if (m.status !== 'pronto') return `<div class="empty">Ainda sem briefing da marca. Toque em <b>🔎 Puxar briefing da marca</b>.</div>`;
  const ul = a => `<ul>${mkList(a).map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
  const block = (t, v) => v && mkList(v).length ? `<div class="mkb"><h4>${t}</h4>${Array.isArray(v) ? ul(v) : `<p>${esc(v)}</p>`}</div>` : '';
  const ch = m.canais || {};
  const links = [['Site', ch.site], ['Instagram', ch.instagram], ['WhatsApp', ch.whatsapp], ...mkList(ch.outros).map(u => ['Outro', u])].filter(x => x[1]);
  const idParts = [(i.cores || []).join(' '), i.fontes, i.estilo].filter(Boolean).join(' · ');
  return `<div class="mkhead">${i.logo ? `<img src="${esc(i.logo)}" alt="Logo" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}<div><b>${esc(l.name)}</b><div class="meta">${esc([m.segmento, l.city].filter(Boolean).join(' · '))}</div><div class="swatches">${swatchHTML(i.cores)}</div></div></div>
    ${m.resumo ? `<p class="mkres">${esc(m.resumo)}</p>` : ''}
    ${block('🛍️ Serviços e produtos', m.oferta)}
    ${block('🎯 Público', m.publico)}
    ${block('🗣️ Tom de voz', m.tom)}
    ${idParts ? block('🎨 Identidade visual', idParts) : block('🎨 Identidade visual', 'Não achei cores e fontes confirmadas. Completar na ficha.')}
    <div class="grid2">${block('✅ O que já tem', m.temHoje)}${block('❌ O que falta na presença digital', m.falta)}</div>
    ${block('💡 O que propor', m.oportunidade)}
    ${links.length ? `<div class="mkb"><h4>🔗 Canais</h4><p>${links.map(([k, u]) => /^https?:\/\//.test(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(k)}</a>` : `${esc(k)}: ${esc(u)}`).join(' · ')}</p></div>` : ''}
    <p class="meta" style="font-size:12px">Puxado em ${esc(new Date(m.prontoEm || Date.now()).toLocaleDateString('pt-BR'))}${mkList(m.fontes).length ? ` · fontes: ${mkList(m.fontes).slice(0, 4).map((u, n) => `<a href="${esc(u)}" target="_blank" rel="noopener">${n + 1}</a>`).join(' ')}` : ''}</p>`;
}
let mkLead = null;
function openBrand(l){
  mkLead = l; $('mk_title').textContent = 'Briefing da marca · ' + l.name;
  $('mk_body').innerHTML = mkHTML(l);
  const s = mk(l).status;
  $('mk_ask').textContent = s === 'pronto' || s === 'erro' ? '🔄 Atualizar briefing' : '🔎 Puxar briefing da marca';
  $('mk_ask').hidden = s === 'pedido'; $('mk_prop').hidden = s !== 'pronto'; $('mk_copy').hidden = s !== 'pronto';
  $('mksheet').hidden = false;
}
function mkText(l){
  const m = mk(l), i = l.identidade || {}, li = a => mkList(a).map(x => '• ' + x).join('\n');
  return [`Briefing da marca · ${l.name}`, m.segmento && `Segmento: ${m.segmento}`, m.resumo, '', mkList(m.oferta).length && `Serviços/produtos:\n${li(m.oferta)}`, m.publico && `Público: ${m.publico}`, m.tom && `Tom de voz: ${m.tom}`,
    `Identidade: ${[i.logo && 'logo ' + i.logo, (i.cores || []).join(' '), i.fontes, i.estilo].filter(Boolean).join(' · ') || 'a confirmar'}`,
    mkList(m.temHoje).length && `Já tem:\n${li(m.temHoje)}`, mkList(m.falta).length && `Falta:\n${li(m.falta)}`, m.oportunidade && `O que propor: ${m.oportunidade}`].filter(x => x !== false && x !== undefined && x !== '').join('\n');
}
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-mkask],[data-mkview]'); if (!t) return;
  const l = LEADS.find(x => x.id === (t.dataset.mkask || t.dataset.mkview)); if (!l) return;
  if (t.hasAttribute('data-mkask')) await askBrand(l); else openBrand(l);
});
$('mk_ask').onclick = async () => { if (mkLead && await askBrand(mkLead)) { $('mksheet').hidden = true; } };
$('mk_prop').onclick = () => { const l = mkLead && LEADS.find(x => x.id === mkLead.id); if (!l) return; $('mksheet').hidden = true; openProp(l); };
$('mk_copy').onclick = async () => { try { await navigator.clipboard.writeText(mkText(mkLead)); toast('Briefing copiado'); } catch { toast('Não consegui copiar'); } };
function refreshBrandViews(){
  if (mkLead && !$('mksheet').hidden) { const l = LEADS.find(x => x.id === mkLead.id); if (l) openBrand(l); }
  if (editing && !$('sheet').hidden) { const l = LEADS.find(x => x.id === editing.id); if (l) $('f_marca').innerHTML = fichaBrand(l); }
}
function fichaBrand(l){
  const s = mk(l).status, id = esc(l.id);
  const txt = s === 'pronto' ? `✅ Pronto em ${esc(new Date(mk(l).prontoEm || Date.now()).toLocaleDateString('pt-BR'))}${mk(l).segmento ? ' · ' + esc(mk(l).segmento) : ''}` : s === 'pedido' ? '⏳ Puxando… aparece aqui sozinho' : s === 'erro' ? '⚠️ Não deu pra puxar' : 'Ainda não puxado';
  return `<div class="row between"><span><b>🔎 Briefing da marca</b><br><span class="meta">${txt}</span></span>${s === 'pronto' || s === 'pedido' || s === 'erro' ? `<button type="button" class="btn ghost sm" data-mkview="${id}">Ver</button>` : `<button type="button" class="btn sm" data-mkask="${id}">Puxar</button>`}</div>`;
}

/* ================= proposta: duas opções (alugado e fixo), com a recomendada em destaque ================= */
function recommend(l){
  const v = String((l.briefing || {}).verba || '').toLowerCase();
  if (/uma vez|à vista|a vista|fixo|ser meu|ser nosso/.test(v)) return 'fixo';
  if (/mensal|alug|parcel/.test(v)) return 'mensal';
  if (svcOf(l) === 'catalogo') return 'mensal';
  return l.size === 'Média' || l.size === 'Grande' ? 'fixo' : 'mensal';
}
function propDefaults(l){
  const k = svcOf(l), S = SERVICES[k], p = l.proposal || {};
  return { service: p.service || k, rec: p.rec || recommend(l), rentIn: p.rentIn ?? '', rentMo: p.rentMo ?? '', fixVal: p.fixVal ?? '', fixMo: p.fixMo ?? '', days: p.days || S.days, items: p.items || S.items.slice(), extra: p.extra || '', valid: p.valid || 15 };
}
function openProp(l){
  propLead = l; const d = propDefaults(l);
  $('pr_title').textContent = 'Proposta · ' + l.name;
  $('pr_service').innerHTML = SVC_KEYS.map(k => `<option value="${k}">${SERVICES[k].icon} ${esc(SERVICES[k].long)}</option>`).join('');
  $('pr_service').value = d.service; $('pr_rec').value = d.rec;
  $('pr_rentIn').value = d.rentIn; $('pr_rentMo').value = d.rentMo; $('pr_fixVal').value = d.fixVal; $('pr_fixMo').value = d.fixMo;
  $('pr_days').value = d.days; $('pr_extra').value = d.extra; $('pr_valid').value = d.valid;
  $('pr_recWhy').textContent = 'Sugestão do app: ' + (recommend(l) === 'mensal' ? 'Alugado' : 'Fixo') + (briefCount(l) ? ' (pelo briefing)' : ' (pelo porte e pelo serviço)');
  propItems(d.items); syncProp(); $('prsheet').hidden = false;
}
function propItems(sel){
  const S = SERVICES[$('pr_service').value];
  $('pr_items').innerHTML = S.items.map((t, i) => `<label><input type="checkbox" data-pi="${i}"${!sel || sel.includes(t) ? ' checked' : ''}> <span>${esc(t)}</span></label>`).join('');
}
const num = id => $(id).value === '' ? '' : +$(id).value;
function propData(){
  const S = SERVICES[$('pr_service').value];
  return { service: $('pr_service').value, rec: $('pr_rec').value, rentIn: num('pr_rentIn'), rentMo: num('pr_rentMo'), fixVal: num('pr_fixVal'), fixMo: num('pr_fixMo'),
    days: +$('pr_days').value || S.days, items: [...$('pr_items').querySelectorAll('[data-pi]')].filter(x => x.checked).map(x => S.items[+x.dataset.pi]),
    extra: $('pr_extra').value.trim(), valid: +$('pr_valid').value || 15 };
}
function optRent(p){ return p.rentMo !== '' ? `${p.rentIn !== '' && p.rentIn > 0 ? `${BRL(p.rentIn)} de entrada + ` : ''}${BRL(p.rentMo)} por mês` : 'a combinar'; }
function optFix(p){ return p.fixVal !== '' ? `${BRL(p.fixVal)} (pagamento único)${p.fixMo !== '' && p.fixMo > 0 ? ` + ${BRL(p.fixMo)}/mês de hospedagem e manutenção` : ''}` : 'a combinar'; }
const RENT_PERKS = 'Atualizações, suporte, hospedagem e domínio incluídos. Sem fidelidade longa.';
const FIX_PERKS = 'O projeto é de vocês. Atualizações e mudanças futuras são cobradas à parte.';
/* o que a proposta usa do briefing da marca: o que falta, a abertura e os resultados escritos pra essa empresa */
function propBrand(l){
  const m = mk(l), ok = m.status === 'pronto';
  const dores = ok && mkList(m.falta).length ? mkList(m.falta) : why(l.signals || {}).map(x => x.charAt(0).toUpperCase() + x.slice(1));
  return { ok, dores, abertura: ok ? (m.abertura || '') : '', ganhos: ok && mkList(m.ganhos).length ? mkList(m.ganhos) : null, tem: ok ? mkList(m.temHoje) : [] };
}
function propText(l, p){
  const S = SERVICES[p.service], B = propBrand(l), dores = B.dores;
  const extras = p.extra ? p.extra.split('\n').map(x => x.trim()).filter(Boolean) : [];
  const star = k => p.rec === k ? ' ⭐ recomendada pra vocês' : '';
  return [
    `*Proposta Start · ${S.long}*`,
    `Para: ${l.name}${l.city ? ' (' + l.city + ')' : ''}`,
    ...(B.abertura ? ['', B.abertura] : []),
    '',
    '*O que a gente viu*',
    ...(dores.length ? dores.map(x => '• ' + x) : ['• Dá pra vender mais com uma presença digital mais forte']),
    '',
    '*A solução*',
    `Criar ${S.pitch}${B.ok ? ', com a identidade visual de vocês (logo, cores e o jeito de falar com os seus clientes)' : ''}.`,
    '',
    '*O que está incluso*',
    ...p.items.map(x => '✓ ' + x), ...extras.map(x => '✓ ' + x),
    '',
    '*Resultados esperados*',
    ...(B.ganhos || S.gains).map(x => '• ' + x),
    '',
    `*Prazo:* ${p.days} dias úteis após a aprovação e o envio do material (logo, fotos e textos)`,
    '',
    '*Investimento: escolha a opção que fica melhor pra vocês*',
    `*Opção 1 · Alugado:* ${optRent(p)}${star('mensal')}`,
    RENT_PERKS,
    `*Opção 2 · Fixo:* ${optFix(p)}${star('fixo')}`,
    FIX_PERKS,
    '',
    `*Validade da proposta:* ${p.valid} dias`,
    '*Próximos passos:* escolher a opção → assinatura do contrato → começamos o projeto.',
    '',
    'Start · marketing e tecnologia para empresas',
  ].join('\n');
}
function syncProp(){ if (propLead) $('pr_preview').textContent = propText(propLead, propData()); }
$('pr_service').addEventListener('input', () => { const S = SERVICES[$('pr_service').value]; $('pr_days').value = S.days; propItems(null); syncProp(); });
$('prform').addEventListener('input', syncProp);
async function saveProp(sent){
  if (!propLead) return;
  const p = propData();
  const patch = { proposal: { ...p, at: today() }, service: p.service, updated: Date.now() };
  if (sent) { patch.stage = 'Proposta enviada'; if (!propLead.next) { const d = new Date(); d.setDate(d.getDate() + 3); patch.next = d.toLocaleDateString('sv-SE'); } }
  try { await col.doc(propLead.id).update(patch); toast(sent ? 'Marcada como enviada · retorno em 3 dias ✓' : 'Proposta salva ✓'); if (sent) $('prsheet').hidden = true; }
  catch { toast('Não consegui salvar a proposta.'); }
}
$('pr_save').onclick = () => saveProp(false);
$('pr_sent').onclick = () => saveProp(true);
$('pr_copy').onclick = async () => { try { await navigator.clipboard.writeText($('pr_preview').textContent); toast('Proposta copiada'); } catch { toast('Selecione o texto e copie'); } };
$('pr_wa').onclick = () => { const u = propLead && waLink(propLead, $('pr_preview').textContent); if (u) window.open(u, '_blank', 'noopener'); else toast('Essa empresa não tem WhatsApp na ficha'); };
$('pr_pdf').onclick = () => {
  if (!propLead) return;
  const l = propLead, p = propData(), S = SERVICES[p.service], B = propBrand(l), dores = B.dores, I = l.identidade || {};
  const brandC = (I.cores || []).find(c => /^#[0-9A-Fa-f]{6}$/.test(c) && !/^#(F{6}|0{6})$/i.test(c)) || '#E0141E';
  const extras = p.extra ? p.extra.split('\n').map(x => x.trim()).filter(Boolean) : [];
  const li = a => a.map(x => `<li>${esc(x)}</li>`).join('');
  const opt = (k, title, price, perks) => `<div class="opt${p.rec === k ? ' rec' : ''}">${p.rec === k ? '<div class="tag">Recomendada pra vocês</div>' : ''}<div class="ot">${title}</div><div class="op">${esc(price)}</div><div class="ok">${esc(perks)}</div></div>`;
  const w = window.open('', '_blank'); if (!w) { toast('Libere pop-ups pra gerar o PDF'); return; }
  w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Proposta Start · ${esc(l.name)}</title><style>
    @page{size:A4;margin:16mm}*{box-sizing:border-box}body{font:12pt/1.55 Arial,Helvetica,sans-serif;color:#151515;margin:0 auto;max-width:820px;padding:24px}@media print{body{padding:0}}
    header{background:#0A0A0A;color:#fff;padding:26px 30px;border-radius:14px}header .k{color:#FF4A4F;font-weight:700;letter-spacing:.08em;font-size:10pt;text-transform:uppercase}
    h1{margin:6px 0 2px;font-size:22pt}h2{font-size:13pt;margin:22px 0 6px;color:#E0141E}ul{margin:0;padding-left:20px}li{margin:3px 0}
    .opts{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:8px}.opt{border:1px solid #ddd;border-radius:12px;padding:14px 16px;position:relative}
    .opt.rec{border:2px solid #E0141E}.tag{position:absolute;top:-11px;left:14px;background:#E0141E;color:#fff;font-size:9pt;font-weight:700;border-radius:99px;padding:2px 10px}
    .ot{font-weight:700;font-size:13pt}.op{font-size:14pt;font-weight:700;margin:6px 0}.ok{font-size:10.5pt;color:#555}
    .client{display:flex;gap:14px;align-items:center;margin-top:16px;padding:14px 16px;border-left:5px solid ${brandC};background:#fafafa;border-radius:10px}.client img{width:56px;height:56px;object-fit:contain;border-radius:10px;background:#fff;border:1px solid #eee}
    footer{margin-top:26px;font-size:10pt;color:#666;border-top:1px solid #eee;padding-top:10px}.btn{position:fixed;right:16px;top:16px;background:#E0141E;color:#fff;border:0;border-radius:10px;padding:10px 16px;font-weight:700;cursor:pointer}
    @media print{.btn{display:none}header,.tag{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
  </style></head><body>
  <button class="btn" onclick="print()">Salvar em PDF</button>
  <header><div class="k">Start · marketing e tecnologia</div><h1>Proposta · ${esc(S.long)}</h1><div>Para <b>${esc(l.name)}</b>${l.city ? ' · ' + esc(l.city) : ''} · ${new Date().toLocaleDateString('pt-BR')}</div></header>
  ${B.ok ? `<div class="client">${I.logo ? `<img src="${esc(I.logo)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}<div>${B.abertura ? esc(B.abertura) : 'Proposta feita a partir do que vimos da ' + esc(l.name) + '.'}</div></div>` : ''}
  <h2>O que a gente viu</h2><ul>${li(dores.length ? dores : ['Dá pra vender mais com uma presença digital mais forte'])}</ul>
  ${B.tem.length ? `<h2>O que vocês já têm (e a gente aproveita)</h2><ul>${li(B.tem)}</ul>` : ''}
  <h2>A solução</h2><p>Criar ${esc(S.pitch)}${B.ok ? ', com a identidade visual de vocês' : ''}.</p>
  <h2>O que está incluso</h2><ul>${li([...p.items, ...extras])}</ul>
  <h2>Resultados esperados</h2><ul>${li(B.ganhos || S.gains)}</ul>
  <h2>Investimento: escolha a opção que fica melhor pra vocês</h2>
  <div class="opts">${opt('mensal', 'Opção 1 · Alugado', optRent(p), RENT_PERKS)}${opt('fixo', 'Opção 2 · Fixo', optFix(p), FIX_PERKS)}</div>
  <p><b>Prazo:</b> ${p.days} dias úteis após a aprovação e o envio do material (logo, fotos e textos). <b>Validade:</b> ${p.valid} dias.</p>
  <h2>Próximos passos</h2><p>Escolher a opção → assinatura do contrato → começamos o projeto.</p>
  <footer>Start · marketing e tecnologia para empresas</footer>
  </body></html>`);
  w.document.close();
};

/* ================= clientes e finanças ================= */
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
  const t = e.target.closest('[data-brief],[data-prop],[data-copy],[data-edit],[data-close],[data-toclient],[data-cedit],[data-paymonth],[data-extra],[data-pedit],[data-markpaid]'); if (!t) return;
  const d = t.dataset;
  if (d.copy) {
    const l = LEADS.find(x => x.id === d.copy); if (!l) return;
    try { await navigator.clipboard.writeText(message(l)); toast('Mensagem copiada'); }
    catch { openForm(l); toast('Selecione a mensagem na ficha pra copiar'); }
  }
  if (d.edit) openForm(LEADS.find(x => x.id === d.edit));
  if (d.prop) openProp(LEADS.find(x => x.id === d.prop));
  if (d.brief) openBrief(LEADS.find(x => x.id === d.brief));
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
['sheet','csheet','psheet','prsheet','brsheet'].forEach(id => $(id).addEventListener('click', e => { if (e.target === $(id)) $(id).hidden = true; }));
document.addEventListener('keydown', e => { if (e.key === 'Escape') ['sheet','csheet','psheet','prsheet','brsheet'].forEach(id => $(id).hidden = true); });

/* ================= abas ================= */
const TABS = ['prospeccao','previas','clientes','financas','ajuda'];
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
    render(); renderPreviews(); refreshBrandViews();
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
