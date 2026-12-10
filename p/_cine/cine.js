// Prévia cinematográfica da Start (site, catálogo, aplicativo ou sistema de gestão).
// Cada prévia (p/<empresa>/index.html) traz só os dados num <script id="previa" type="application/json">;
// o visual vem daqui e do cine.css, então melhorar estes dois arquivos melhora todas as prévias.
(() => {
  const D = JSON.parse(document.getElementById('previa').textContent || '{}');
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const https = u => /^https:\/\//i.test(String(u || '')) ? String(u) : '';
  const hex = (c, f) => /^#?[0-9a-f]{6}$/i.test(c || '') ? '#' + String(c).replace('#', '') : f;
  const lista = v => Array.isArray(v) ? v : [];
  const PATH = { check: 'M5 12.5 10 17 19 7', dir: 'M9 6l6 6-6 6', esq: 'M15 6l-6 6 6 6', pin: 'M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z M12 9.5m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0', ig: 'M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4Z M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z M17.5 6.5h.01', fone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2' };
  const svg = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${PATH[n]}"/></svg>`;
  const WA = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.6 0-3.1-.4-4.4-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.8-1.2.2-.6.2-1.1.1-1.2l-.4-.3Z"/></svg>';

  /* ---------- dados ---------- */
  const nome = String(D.nome || 'Sua empresa').slice(0, 60), N = esc(nome);
  const cidade = String(D.cidade || '');
  const servico = ['site', 'catalogo', 'app', 'gestao'].includes(D.servico) ? D.servico : 'site';
  const cor = hex(D.cor, '#9A6B3A');
  const fotos = lista(D.fotos).map(https).filter(Boolean).slice(0, 6);
  const logo = https(D.logo);
  let wa = String(D.wa || '').replace(/\D/g, '');
  if (wa.length === 10 || wa.length === 11) wa = '55' + wa;
  const waLink = msg => wa ? `https://wa.me/${wa}?text=${encodeURIComponent(msg)}` : '#contato';
  const waAttr = wa ? ' target="_blank" rel="noopener"' : '';
  const ig = String(D.ig || '').replace(/^@/, '').replace(/[^\w.]/g, '');
  const servicos = lista(D.servicos).slice(0, 6), produtos = lista(D.produtos).slice(0, 9);
  const difs = lista(D.difs).slice(0, 3), passos = lista(D.passos).slice(0, 3);
  const oferta = (lista(D.oferta).length ? lista(D.oferta) : servicos.map(s => s[0])).map(String);
  const cta = D.cta || 'Falar no WhatsApp';
  const ola = 'Olá! Vim pelo site da ' + nome;

  /* ---------- cor e fontes ---------- */
  const luz = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const R = document.documentElement.style;
  R.setProperty('--a', cor); R.setProperty('--ai', luz(cor) > .42 ? '#111' : '#fff');
  /* variações: tema (creme, noite, cor, branco), título à esquerda ou centro, par de fontes */
  const tema = ['creme', 'noite', 'cor', 'branco'].includes(D.tema) ? D.tema : 'creme';
  document.body.classList.add('t-' + tema);
  if (!fotos.length) document.body.classList.add('sem-foto');
  if (D.hero === 'esquerda') document.body.classList.add('h-esq');
  const FONTES = {
    manrope: ['Manrope', 'Manrope:wght@400;500;600', 0],
    fraunces: ['Fraunces', 'Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600', 1],
    playfair: ['Playfair Display', 'Playfair+Display:wght@400;500;600', 1],
    cormorant: ['Cormorant Garamond', 'Cormorant+Garamond:wght@400;500;600', 1],
    syne: ['Syne', 'Syne:wght@500;600;700', 0],
    dmserif: ['DM Serif Display', 'DM+Serif+Display', 1],
    outfit: ['Outfit', 'Outfit:wght@400;500;600', 0],
  };
  // fonte da própria marca (quando o briefing achou uma do Google Fonts), senão a sorteada
  const marcaFonte = /^[A-Za-z0-9 ]{3,40}$/.test(String(D.fonteMarca || '')) ? String(D.fonteMarca).trim() : '';
  const F = marcaFonte ? [marcaFonte, marcaFonte.replace(/ /g, '+') + ':wght@400;500;600;700', 0] : (FONTES[D.fonte] || FONTES.manrope);
  if (F[2]) document.body.classList.add('f-serif');
  R.setProperty('--fd', `"${F[0]}", ${F[2] ? 'Georgia, serif' : 'system-ui, sans-serif'}`);
  const lk = document.createElement('link'); lk.rel = 'stylesheet';
  lk.href = `https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..125,400..600&family=${F[1]}&display=swap`;
  document.head.appendChild(lk);

  /* ---------- ajudantes ---------- */
  const limpa = w => w.toLowerCase().replace(/[.,!?;:]+$/, '');
  const palavras = (t, destaque) => {
    const ws = String(t || '').split(/\s+/).filter(Boolean);
    const dz = String(destaque || '').split(/\s+/).filter(Boolean).map(limpa);
    let ini = -1;
    if (dz.length) for (let i = 0; i <= ws.length - dz.length; i++) if (dz.every((d, k) => limpa(ws[i + k]) === d)) ini = i;
    return ws.map((w, i) => `<span class="p"><span style="transition-delay:${(i * .06).toFixed(2)}s"${ini >= 0 && i >= ini && i < ini + dz.length ? ' class="ouro"' : ''}>${esc(w)}</span></span>`).join(' ');
  };
  const img = (u, alt, cls = '') => u ? `<img${cls ? ` class="${cls}"` : ''} src="${esc(u)}" alt="${esc(alt)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : '';
  const inicial = esc((nome.trim()[0] || 'S').toUpperCase());
  const emb = () => `<span class="emb">${logo ? `<img src="${esc(logo)}" alt="" referrerpolicy="no-referrer" onerror="this.replaceWith(document.createTextNode('${inicial}'))">` : inicial}</span>`;
  const ultima = t => String(t || '').trim().split(/\s+/).pop();

  /* ---------- blocos por serviço ---------- */
  const blocoServicos = servicos.length ? `
  <section id="servicos" class="luzfundo"><div class="box c">
    <p class="rot entra">${esc(D.servicosRotulo || 'O que fazemos')}</p>
    <h2 class="h2 sobe" style="margin-top:20px">${palavras(D.servicosTitulo || 'Feito com cuidado, do começo ao fim.')}</h2>
    <div class="cards">${servicos.map((s, i) => `<article class="cartao entra" style="transition-delay:${(i % 3) * .1}s"><span class="n">${String(i + 1).padStart(2, '0')}</span><h3>${esc(s[0])}</h3><p>${esc(s[1] || '')}</p><span class="rodape">${N}</span></article>`).join('')}</div>
    <div class="entra" style="margin-top:56px"><a class="btn claro" href="${esc(waLink(ola))}"${waAttr}>${esc(cta)}</a><p class="sob">${esc(D.ctaNota || 'Resposta pelo WhatsApp')}</p></div>
  </div></section>` : '';

  const blocoCatalogo = servico === 'catalogo' && produtos.length ? `
  <section id="catalogo" class="luzfundo"><div class="box c">
    <p class="rot entra">Catálogo</p>
    <h2 class="h2 sobe" style="margin-top:20px">${palavras(D.catalogoTitulo || 'Escolha. A gente prepara.')}</h2>
    <p class="lead entra" style="margin-top:20px">Monte o pedido aqui e ele chega pronto no WhatsApp da ${N}.</p>
    <div class="prods">${produtos.map((p, i) => `<article class="prod entra" style="transition-delay:${(i % 3) * .08}s"><div class="ft">${fotos.length > 1 ? img(fotos[1 + (i % (fotos.length - 1))], p[0]) : '<span>foto do produto</span>'}</div><div class="tx"><h3>${esc(p[0])}</h3>${p[1] ? `<span class="pr">${esc(p[1])}</span>` : ''}<p>${esc(p[2] || '')}</p><button type="button" data-prod="${i}">Adicionar ao pedido</button></div></article>`).join('')}</div>
  </div></section>
  <div class="sacola" id="sacola"><span id="sacolaTx"></span><a class="btn" id="sacolaBt" href="#"${waAttr}>Enviar pedido</a></div>` : '';

  const s0 = servicos[0] ? servicos[0][0] : (oferta[0] || 'Atendimento');
  const blocoApp = servico === 'app' ? `
  <section class="appsec" id="app"><div class="box c">
    <p class="rot entra">O aplicativo</p>
    <h2 class="h2 sobe" style="margin-top:20px">${palavras(D.appTitulo || `A ${nome} no celular de cada cliente.`, D.appDestaque || nome)}</h2>
    <p class="lead entra" style="margin-top:22px">${esc(D.appTexto || 'Com o ícone da marca na tela inicial: o cliente agenda ou pede sozinho e recebe os avisos na hora.')}</p>
    <div class="cels entra">
      <div class="cel"><div class="tela"><span class="ola">Novidades</span><span class="tt">Avisos</span>
        <div class="bx not"><i></i><div><b>Seu horário é amanhã</b><br><span class="ola">Toque pra confirmar</span></div></div>
        <div class="bx not"><i></i><div><b>Novidade da semana</b><br><span class="ola">${N}</span></div></div>
        <div class="bx not"><i></i><div><b>Pedido confirmado</b><br><span class="ola">Obrigado pela preferência</span></div></div></div></div>
      <div class="cel"><div class="tela"><span class="ola">Olá! 👋</span><span class="tt">Agende na ${N}</span>
        <div class="bx">${esc(s0)}</div>
        <div class="dias"><span>seg</span><span class="on">ter</span><span>qua</span><span>qui</span><span>sex</span></div>
        <div class="hor"><span>09:00</span><span class="on">10:30</span><span>14:00</span><span>15:30</span><span>17:00</span><span>18:30</span></div>
        <div class="bx">🔔 Lembrete um dia antes</div><div class="bt">Confirmar horário</div></div></div>
      <div class="cel"><div class="tela"><span class="ola">Sua conta</span><span class="tt">Histórico</span>
        ${(oferta.length ? oferta : ['Atendimento']).slice(0, 4).map(o => `<div class="bx lin"><span>${esc(o)}</span><span class="ola">✓</span></div>`).join('')}
        <div class="bt">Pedir de novo</div></div></div>
    </div>
    <div class="ok-lista">${['Agendamento ou pedido em poucos toques', 'Lembretes automáticos no celular', 'Ícone da marca na tela do cliente', 'Histórico e novidades num lugar só'].map(t => `<div class="entra">${svg('check')}${t}</div>`).join('')}</div>
  </div></section>` : '';

  const itens = (lista(D.gestaoItens).length ? lista(D.gestaoItens) : (oferta.length ? oferta : ['Item A', 'Item B', 'Item C', 'Item D'])).slice(0, 5);
  const blocoGestao = servico === 'gestao' ? `
  <section id="gestao" class="luzfundo2"><div class="box c">
    <p class="rot entra">O sistema</p>
    <h2 class="h2 sobe" style="margin-top:20px">${palavras(D.gestaoTitulo || 'Estoque, equipe e vendas. Tudo numa tela.', D.gestaoDestaque || 'numa tela.')}</h2>
    <p class="lead entra" style="margin-top:22px">${esc(D.gestaoTexto || `O painel da ${nome}: o que entrou, o que saiu e o que está acabando, no computador e no celular.`)}</p>
    <div class="note entra" id="painel"><div class="painel">
      <aside><b><i></i>${N}</b>${['Início', 'Vendas', 'Estoque', 'Equipe', 'Clientes', 'Relatórios'].map((m, i) => `<span${i === 0 ? ' class="on"' : ''}>${m}</span>`).join('')}</aside>
      <main>
        <div class="lin"><h4>Bom dia! 👋</h4><span style="color:var(--mu);font-size:12px">Visão de hoje</span></div>
        <div class="kpis"><div class="kpi"><small>Vendas do dia</small><b>48</b><em>na semana: 312</em></div><div class="kpi"><small>Pedidos abertos</small><b>9</b><em>3 pra entregar hoje</em></div><div class="kpi"><small>Estoque baixo</small><b>1</b><em>repor esta semana</em></div><div class="kpi"><small>Equipe hoje</small><b>6</b><em>escala completa</em></div></div>
        <div class="duas">
          <div class="bloco"><h5>Vendas da semana</h5><div class="barras">${[42, 58, 50, 72, 64, 88, 76].map(h => `<i style="--h:${h}%"></i>`).join('')}</div></div>
          <div class="bloco"><h5>Estoque</h5><div class="est">${itens.map((o, i) => { const w = [82, 64, 18, 55, 91][i]; return `<div><span>${esc(o)}</span><u class="${w < 25 ? 'baixo' : ''}" style="--w:${w}%"></u></div>`; }).join('')}</div></div>
        </div>
      </main>
    </div></div>
    <p class="exemplo entra">Números de exemplo, só pra mostrar como fica.</p>
  </div></section>` : '';

  const legendas = lista(D.galeria).length ? lista(D.galeria) : ['O espaço', 'Os detalhes', 'Bastidores', 'O atendimento', 'Do jeito da casa'];
  const nGal = Math.max(5, Math.min(6, fotos.length));
  const blocoGaleria = `
  <section id="galeria" class="luzfundo2" style="padding-bottom:110px"><div class="box">
    <p class="rot entra">${esc(D.galeriaRotulo || 'Por dentro')}</p>
    <h2 class="h2 sobe" style="margin-top:18px;max-width:18ch">${palavras(D.galeriaTitulo || `Um pouco da ${nome}.`)}</h2>
  </div>
  <div class="carr entra"><div class="trilho" id="trilho">${Array.from({ length: nGal }, (_, i) => `<figure><div class="ft">${fotos[i] ? img(fotos[i], legendas[i % legendas.length]) : '<span class="vaz">foto da empresa</span>'}</div><figcaption>${esc(legendas[i % legendas.length])}</figcaption></figure>`).join('')}</div></div>
  <div class="box"><div class="ctrl entra"><span class="rot">Arraste</span><div class="barra"><i id="barraI"></i></div><button type="button" id="ant" aria-label="Anterior">${svg('esq')}</button><button type="button" id="prox" aria-label="Próxima">${svg('dir')}</button></div></div>
  </section>`;

  const fotoFilme = fotos[1] || fotos[0];
  const blocoFilme = `
  <div class="filme">${fotoFilme ? img(fotoFilme, nome, 'par') : '<div class="semfoto"><i></i><i></i></div>'}
    <div class="box"><h2 class="sobe">${palavras(D.filmeTitulo || 'Onde tudo acontece.')}</h2></div></div>`;

  const blocoPassos = passos.length ? `
  <section class="passos luzfundo"><div class="box">
    <p class="rot entra">Como funciona</p>
    <h2 class="h2 sobe" style="margin-top:18px">${palavras(D.passosTitulo || 'Simples assim.')}</h2>
    <div class="tres entra">${passos.map((p, i) => `<div class="passo"><span class="bola">0${i + 1}</span><b>${esc(p)}</b></div>`).join('')}</div>
  </div></section>` : '';

  const contato = [cidade && `<span>${svg('pin')}${esc(cidade)}</span>`, ig && `<span>${svg('ig')}@${esc(ig)}</span>`, D.wa && `<span>${svg('fone')}${esc(D.wa)}</span>`].filter(Boolean).join('');
  const ancora = servico === 'catalogo' && produtos.length ? 'catalogo' : servico === 'app' ? 'app' : servico === 'gestao' ? 'gestao' : (servicos.length ? 'servicos' : '');
  const navs = [[servicos.length, 'servicos', 'Serviços'], [ancora === 'catalogo', 'catalogo', 'Catálogo'], [servico === 'app', 'app', 'Aplicativo'], [servico === 'gestao', 'gestao', 'Sistema'], [1, 'galeria', 'Galeria'], [1, 'contato', 'Contato']].filter(x => x[0]);
  const ctaHero = D.ctaHero || ({ catalogo: 'Ver o catálogo', app: 'Conhecer o app', gestao: 'Ver o sistema' }[ancora] || cta);
  const tFinal = D.finalTitulo || 'Vamos conversar?';

  document.getElementById('app').innerHTML = `
  <div class="intro" id="intro" aria-hidden="true"><div class="faixa c"></div><div class="faixa b"></div>
    <div class="meio">${emb()}<div class="nome">${[...nome].map((ch, i) => ch === ' ' ? ' ' : `<span style="animation-delay:${(.2 + i * .04).toFixed(2)}s">${esc(ch)}</span>`).join('')}</div><div class="linha"></div><div class="frase">${esc(D.frase || cidade)}</div></div>
    <span class="pular">Toque pra entrar</span></div>
  <div class="grao"></div>

  <header class="topo" id="topo"><div class="box">
    <a class="marca" href="#">${emb()}<span>${N}</span></a>
    <nav>${navs.map(n => `<a href="#${n[1]}">${n[2]}</a>`).join('')}</nav>
    <a class="btn" href="${esc(waLink(ola))}"${waAttr}>Fale conosco</a>
  </div></header>

  <section class="hero">
    <div class="fundo">${fotos[0] ? img(fotos[0], 'Foto da ' + nome) : '<div class="semfoto"><i></i><i></i></div>'}</div>
    <div class="box">
      <div class="nomeh entra">${emb()}<span>${N}</span></div>
      <div class="data entra">${esc(D.tag || [D.segmento, cidade].filter(Boolean).join(' · '))}</div>
      <h1 class="sobe" id="h1">${palavras(D.titulo || nome, D.destaque || ultima(D.titulo || nome))}</h1>
      <p class="sub entra">${esc(D.sub || '')}</p>
      <a class="btn entra" href="${esc(ancora ? '#' + ancora : waLink(ola))}"${ancora ? '' : waAttr}>${esc(ctaHero)}</a>
    </div>
    <span class="rolar"></span>
  </section>

  <section class="manif luzfundo" id="sobre"><div class="estreita c">
    <p class="rot entra">${esc(D.sobreRotulo || 'Sobre a ' + nome)}</p>
    <p class="grande" id="grande">${String(D.sobre || '').split(/\s+/).filter(Boolean).map(w => `<span>${esc(w)}</span>`).join(' ')}</p>
  </div>
  ${difs.length ? `<div class="box"><div class="cards">${difs.map((d, i) => `<article class="cartao entra" style="transition-delay:${i * .12}s"><span class="n">0${i + 1}</span><h3>${esc(d[0])}</h3><p>${esc(d[1] || '')}</p></article>`).join('')}</div></div>` : ''}
  </section>

  ${blocoCatalogo}${blocoApp}${blocoGestao}${blocoServicos}${blocoFilme}${blocoGaleria}${blocoPassos}

  <section class="final" id="contato"><div class="fundo">${fotos[2] ? img(fotos[2], nome) : '<div class="semfoto"><i></i><i></i></div>'}</div>
    <div class="box">
      <p class="rot entra">${N}</p>
      <h2 class="sobe">${palavras(tFinal, D.finalDestaque || ultima(tFinal))}</h2>
      <p class="lead entra">${esc(D.finalTexto || 'Chama no WhatsApp. A resposta é rapidinha.')}</p>
      <a class="btn entra" href="${esc(waLink(ola))}"${waAttr}>${esc(cta)}</a>
      ${contato ? `<div class="contato entra">${contato}</div>` : ''}
    </div>
  </section>
  <footer><div class="box"><span>© ${new Date().getFullYear()} ${N}${cidade ? ' · ' + esc(cidade) : ''}</span><span>Feito pela Start</span></div></footer>
  <a class="wa" href="${esc(waLink(ola))}"${waAttr} aria-label="Falar no WhatsApp">${WA}</a>
  ${D.semSelo ? '' : '<div class="previa">Prévia · <b>Start</b></div>'}`;

  /* ---------- cor tirada da logo (quando o briefing não trouxe cores) ---------- */
  if (logo && !D.corDaMarca) {
    const im = new Image(); im.crossOrigin = 'anonymous'; im.referrerPolicy = 'no-referrer';
    im.onload = () => { try {
      const c = document.createElement('canvas'); c.width = c.height = 40; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 40, 40);
      const px = x.getImageData(0, 0, 40, 40).data, cont = {};
      for (let i = 0; i < px.length; i += 4) { if (px[i + 3] < 200) continue; const r = px[i], g = px[i + 1], b = px[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 510, s = mx === mn ? 0 : (mx - mn) / (255 - Math.abs(mx + mn - 255)); if (s < .3 || l < .12 || l > .85) continue; const k = [r, g, b].map(v => Math.round(v / 24) * 24).join(','); cont[k] = (cont[k] || 0) + 1 + s; }
      const best = Object.entries(cont).sort((a, b) => b[1] - a[1])[0];
      if (best && best[1] > 20) { const h = '#' + best[0].split(',').map(v => Math.min(255, +v).toString(16).padStart(2, '0')).join(''); R.setProperty('--a', h); R.setProperty('--ai', luz(h) > .42 ? '#111' : '#fff'); }
    } catch {} };
    im.src = logo;
  }

  /* ---------- abertura de cinema ---------- */
  const intro = document.getElementById('intro');
  const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mostrarHero = () => { document.getElementById('h1').classList.add('on'); document.querySelectorAll('.hero .entra').forEach((e, i) => setTimeout(() => e.classList.add('on'), 250 + i * 200)); };
  let jaViu = null; try { jaViu = sessionStorage.getItem('cine-' + location.pathname); } catch {}
  const abrir = () => {
    if (intro.classList.contains('abre')) return;
    intro.classList.add('abre'); document.body.classList.remove('travado');
    try { sessionStorage.setItem('cine-' + location.pathname, '1'); } catch {}
    setTimeout(mostrarHero, 450); setTimeout(() => intro.remove(), 1600);
  };
  if (reduz || jaViu || new URLSearchParams(location.search).has('sem-intro')) { intro.remove(); requestAnimationFrame(mostrarHero); }
  else { document.body.classList.add('travado'); intro.addEventListener('click', abrir); setTimeout(abrir, 3400); }

  /* ---------- entrar ao rolar ---------- */
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('on'); io.unobserve(e.target); } }), { threshold: .12, rootMargin: '0px 0px -6% 0px' });
  document.querySelectorAll('.entra, .sobe, #painel').forEach(el => { if (!el.closest('.hero')) io.observe(el); });

  /* ---------- manifesto, parallax, topo ---------- */
  const grande = [...document.querySelectorAll('#grande span')], topo = document.getElementById('topo');
  const pars = [...document.querySelectorAll('.filme img.par')], fundoHero = document.querySelector('.hero .fundo');
  let pend = false;
  const quadro = () => {
    pend = false; const h = innerHeight;
    topo.classList.toggle('cheio', scrollY > h * .7);
    if (grande.length) {
      const r = document.getElementById('grande').getBoundingClientRect();
      const n = Math.round(Math.min(1, Math.max(0, (h * .82 - r.top) / (r.height + h * .3))) * grande.length);
      grande.forEach((s, i) => s.classList.toggle('acesa', i < n));
    }
    pars.forEach(im => { const r = im.parentNode.getBoundingClientRect(); if (r.bottom > 0 && r.top < h) im.style.transform = `translateY(${(r.top + r.height / 2 - h / 2) * -.12}px)`; });
    if (fundoHero && scrollY < h) fundoHero.style.transform = `translateY(${scrollY * .3}px)`;
  };
  addEventListener('scroll', () => { if (!pend) { pend = true; requestAnimationFrame(quadro); } }, { passive: true });
  quadro();

  /* ---------- carrossel "arraste" ---------- */
  const tr = document.getElementById('trilho'), bi = document.getElementById('barraI');
  const atualizaBarra = () => { const max = tr.scrollWidth - tr.clientWidth, vis = Math.min(1, tr.clientWidth / tr.scrollWidth); bi.style.width = (vis * 100) + '%'; bi.style.left = (max > 0 ? tr.scrollLeft / max * (100 - vis * 100) : 0) + '%'; };
  tr.addEventListener('scroll', atualizaBarra, { passive: true }); addEventListener('resize', atualizaBarra); atualizaBarra();
  const passo = () => (tr.querySelector('figure')?.offsetWidth || 300) + 18;
  document.getElementById('prox').onclick = () => tr.scrollBy({ left: passo(), behavior: 'smooth' });
  document.getElementById('ant').onclick = () => tr.scrollBy({ left: -passo(), behavior: 'smooth' });
  let arr = null;
  tr.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; arr = { x: e.clientX, l: tr.scrollLeft }; tr.style.scrollSnapType = 'none'; e.preventDefault(); });
  addEventListener('pointermove', e => { if (arr) tr.scrollLeft = arr.l - (e.clientX - arr.x); });
  addEventListener('pointerup', () => { if (arr) { arr = null; tr.style.scrollSnapType = ''; } });

  /* ---------- pedido do catálogo ---------- */
  if (document.getElementById('sacola')) {
    const sel = new Set();
    document.querySelectorAll('[data-prod]').forEach(b => b.addEventListener('click', () => {
      const i = Number(b.dataset.prod); sel.has(i) ? sel.delete(i) : sel.add(i);
      b.classList.toggle('ok', sel.has(i)); b.textContent = sel.has(i) ? 'No pedido ✓' : 'Adicionar ao pedido';
      document.getElementById('sacola').classList.toggle('on', sel.size > 0);
      document.getElementById('sacolaTx').textContent = `${sel.size} ${sel.size === 1 ? 'item' : 'itens'} no pedido`;
      document.getElementById('sacolaBt').href = waLink(`Olá! Quero fazer um pedido na ${nome}:\n` + [...sel].map(k => `• ${produtos[k][0]}${produtos[k][1] ? ' (' + produtos[k][1] + ')' : ''}`).join('\n'));
    }));
  }
})();
