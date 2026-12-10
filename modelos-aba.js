// Aba "Modelos": monta prévias de site e de página de vendas na hora, só trocando nome, estilo e cor.
import { NICHOS, ESTILOS_SITE, TIPOS_INFO, ESTILOS_VENDA } from './modelos/catalogo.js';

const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const MODOS = {
  site: {
    pagina: 'modelos/site.html', estilos: ESTILOS_SITE, padrao: 'moderno',
    campos: [
      ['n', 'Nome da empresa', 'text', 'Ex.: Studio Aurora'],
      ['ni', 'Nicho', 'select', Object.fromEntries(Object.entries(NICHOS).map(([k, v]) => [k, v.nome]))],
      ['ci', 'Cidade', 'text', 'Ex.: Brasília'],
      ['w', 'WhatsApp (opcional)', 'tel', 'DDD + número'],
      ['ig', 'Instagram (opcional)', 'text', '@empresa'],
    ],
    corPadrao: v => NICHOS[v.ni]?.cor,
    pedido: (v, link) => `Claude, faz a prévia de site da empresa "${v.n || 'NOME DA EMPRESA'}" (${NICHOS[v.ni].nome}${v.ci ? ', ' + v.ci : ''}) no repositório prospeccao-start.
Parte deste modelo que montei na aba Modelos da Start: ${link}
Salva em p/<nome-da-empresa>/index.html, com noindex e a marca "Prévia · Start".
Usa o briefing da marca da empresa (logo, cores, fontes, fotos do Instagram, serviços e endereço reais) e troca os textos e espaços de exemplo pelos dados de verdade. Não inventa avaliações nem números.`,
  },
  vendas: {
    pagina: 'modelos/vendas.html', estilos: ESTILOS_VENDA, padrao: 'lancamento',
    campos: [
      ['p', 'Nome do produto', 'text', 'Ex.: Método Primeiros Passos'],
      ['x', 'Nome da expert', 'text', 'Ex.: Ana Ribeiro'],
      ['ti', 'Tipo de produto', 'select', Object.fromEntries(Object.entries(TIPOS_INFO).map(([k, v]) => [k, v.nome]))],
      ['t', 'Tema (o que ensina)', 'text', 'Ex.: maquiagem profissional'],
      ['v', 'Preço (R$)', 'text', 'Ex.: 497'],
      ['w', 'WhatsApp (opcional)', 'tel', 'DDD + número'],
    ],
    corPadrao: v => TIPOS_INFO[v.ti]?.cor,
    pedido: (v, link) => `Claude, faz a página de vendas do infoproduto "${v.p || 'NOME DO PRODUTO'}" da expert ${v.x || 'NOME DA EXPERT'} (${TIPOS_INFO[v.ti].nome}${v.t ? ', sobre ' + v.t : ''}) no repositório prospeccao-start.
Parte deste modelo que montei na aba Modelos da Start: ${link}
Salva em p/<nome-do-produto>/index.html, com noindex e a marca "Prévia · Start".
Usa a identidade da expert (fotos, cores, tom de voz) e troca os textos e espaços de exemplo pelos dados de verdade: módulos, bônus, preço, link de checkout. Não inventa depoimentos nem resultados.`,
  },
};

const estado = {
  site: { e: 'moderno', ni: 'restaurante', c: '' },
  vendas: { e: 'lancamento', ti: 'curso', c: '' },
};
let modo = 'site', aparelho = 'pc', tTimer;

function lerLembrado() {
  try { const s = JSON.parse(localStorage.getItem('start-modelos') || 'null'); if (s?.site) Object.assign(estado.site, s.site); if (s?.vendas) Object.assign(estado.vendas, s.vendas); } catch {}
}
function lembrar() { try { localStorage.setItem('start-modelos', JSON.stringify(estado)); } catch {} }

function url(m = modo, extra = {}) {
  const { cManual, ...v } = { ...estado[m], ...extra };
  const p = new URLSearchParams();
  Object.entries(v).forEach(([k, val]) => { if (val) p.set(k, val); });
  return new URL(MODOS[m].pagina + '?' + p.toString(), location.href).href;
}

function montarForm() {
  const M = MODOS[modo], v = estado[modo];
  $('mdForm').innerHTML = M.campos.map(([k, rot, tipo, ph]) => {
    if (tipo === 'select') return `<label class="mdf"><span>${rot}</span><select data-k="${k}">${Object.entries(ph).map(([ok, on]) => `<option value="${ok}"${v[k] === ok ? ' selected' : ''}>${esc(on)}</option>`).join('')}</select></label>`;
    return `<label class="mdf"><span>${rot}</span><input data-k="${k}" type="${tipo}" placeholder="${esc(ph)}" value="${esc(v[k] || '')}" maxlength="60"></label>`;
  }).join('') + `<label class="mdf"><span>Cor da marca</span><div class="mdcor"><input type="color" data-k="c" value="#${v.c || M.corPadrao(v)}"><button type="button" class="btn ghost sm" id="mdCorReset">Cor sugerida</button></div></label>`;
  $('mdEstilos').innerHTML = Object.entries(M.estilos).map(([k, e]) => `<button type="button" class="chip${v.e === k ? ' on' : ''}" data-est="${k}" title="${esc(e.desc)}">${esc(e.nome)}</button>`).join('');
  $('mdCorReset').onclick = () => { v.c = ''; v.cManual = 0; montarForm(); atualizar(true); };
}

function atualizar(agora) {
  clearTimeout(tTimer);
  tTimer = setTimeout(() => {
    const link = url();
    if ($('mdFrame').dataset.src !== link) { $('mdFrame').dataset.src = link; $('mdFrame').src = link; }
    $('mdLink').textContent = link;
    montarGaleria();
    lembrar();
  }, agora ? 0 : 450);
}

function montarGaleria() {
  const M = MODOS[modo], v = estado[modo];
  const chave = modo + JSON.stringify({ ...v, e: '' });
  if ($('mdGal').dataset.k === chave) { marcarGaleria(); return; }
  $('mdGal').dataset.k = chave;
  $('mdGal').innerHTML = Object.entries(M.estilos).map(([k, e]) => `
    <button type="button" class="mdthumb" data-est="${k}" aria-label="Usar estilo ${esc(e.nome)}">
      <div class="mdmini"><iframe loading="lazy" tabindex="-1" aria-hidden="true" src="${esc(url(modo, { e: k, limpo: '1' }))}"></iframe></div>
      <b>${esc(e.nome)}</b><span>${esc(e.desc)}</span>
    </button>`).join('');
  marcarGaleria(); requestAnimationFrame(escala);
}
function marcarGaleria() { document.querySelectorAll('#mdGal .mdthumb').forEach(b => b.classList.toggle('on', b.dataset.est === estado[modo].e)); }

function escala() {
  const box = $('mdTela'), f = $('mdFrame');
  const largura = aparelho === 'pc' ? 1280 : 390;
  const s = Math.min(1, box.clientWidth / largura);
  f.style.width = largura + 'px'; f.style.height = (aparelho === 'pc' ? 800 : 780) + 'px';
  f.style.transform = `scale(${s})`;
  box.style.height = ((aparelho === 'pc' ? 800 : 780) * s) + 'px';
  box.classList.toggle('cel', aparelho === 'cel');
  document.querySelectorAll('#mdGal .mdmini').forEach(m => m.style.setProperty('--s', m.clientWidth / 1280));
}

async function copiar(txt, botao, ok) {
  try { await navigator.clipboard.writeText(txt); }
  catch { const t = document.createElement('textarea'); t.value = txt; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); }
  const antes = botao.textContent; botao.textContent = ok; setTimeout(() => botao.textContent = antes, 1800);
}

function iniciar() {
  if (!$('v-modelos')) return;
  lerLembrado();
  document.querySelectorAll('[data-modo]').forEach(b => b.addEventListener('click', () => {
    modo = b.dataset.modo;
    document.querySelectorAll('[data-modo]').forEach(x => x.classList.toggle('on', x === b));
    montarForm(); atualizar(true);
  }));
  document.querySelectorAll('[data-aparelho]').forEach(b => b.addEventListener('click', () => {
    aparelho = b.dataset.aparelho;
    document.querySelectorAll('[data-aparelho]').forEach(x => x.classList.toggle('on', x === b));
    escala();
  }));
  $('mdForm').addEventListener('input', e => {
    const k = e.target.dataset.k; if (!k) return;
    estado[modo][k] = k === 'c' ? e.target.value.slice(1).toUpperCase() : e.target.value;
    // trocou o nicho/tipo e a cor ainda é a sugerida: acompanha a cor do novo nicho
    if ((k === 'ni' || k === 'ti') && !estado[modo].cManual) { estado[modo].c = ''; montarForm(); }
    if (k === 'c') estado[modo].cManual = 1;
    atualizar(e.target.tagName === 'SELECT');
  });
  $('mdEstilos').addEventListener('click', e => { const b = e.target.closest('[data-est]'); if (!b) return; estado[modo].e = b.dataset.est; montarForm(); atualizar(true); });
  $('mdGal').addEventListener('click', e => { const b = e.target.closest('[data-est]'); if (!b) return; estado[modo].e = b.dataset.est; montarForm(); atualizar(true); $('mdTela').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
  $('mdCopiar').onclick = e => copiar(url(), e.currentTarget, 'Link copiado ✓');
  $('mdAbrir').onclick = () => window.open(url(), '_blank', 'noopener');
  $('mdClaude').onclick = e => copiar(MODOS[modo].pedido(estado[modo], url()), e.currentTarget, 'Pedido copiado ✓');
  new ResizeObserver(escala).observe($('mdTela'));
  montarForm(); escala(); atualizar(true);
}
iniciar();
