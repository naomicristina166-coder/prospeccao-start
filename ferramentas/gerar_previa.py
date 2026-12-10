#!/usr/bin/env python3
"""Gera a prévia cinematográfica de uma empresa em p/<id>/index.html.

Uso:
  python3 ferramentas/gerar_previa.py empresa.json [textos.json]

empresa.json: o lead como vem do banco, {"id": "...", "data": {...}} (precisa de name; usa marca, identidade, city, wa, ig, niche, service).
textos.json (opcional, mas recomendado): os textos do site, escritos no tom da marca:
  {"frase": "...", "tag": "...", "titulo": "...", "sub": "...", "cta": "...",
   "sobre": "...", "servicosTitulo": "...", "servicos": [["nome","descrição"]], "produtos": [["nome","preço ou vazio","descrição"]],
   "difs": [["título","texto"]], "passos": ["...","...","..."], "galeria": ["legenda1",...], "finalTitulo": "...", "finalTexto": "..."}
Sem textos.json, monta uma versão básica a partir do briefing.

Imprime o caminho do arquivo criado. Não inventa nada: só usa o que está no briefing e nos textos.
"""
import colorsys, html, json, re, sys, unicodedata
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
BASE_URL = 'https://naomicristina166-coder.github.io/prospeccao-start/p/'

CLIMA_NICHO = [
    (r'advoc|contab|imobili|odonto|dent|clínica|clinica|estétic|estetic|ótica|otica|móveis|moveis|joia', 'elegante'),
    (r'barbe|academia|crossfit|luta|hamburg|oficina|mecân|mecan|auto|distribu|constru|tattoo|tatu', 'forte'),
    (r'doce|confeit|padar|café|cafe|flor|pet|restaur|comida|marmit|bolo|sorvet|salão|salao|cabel|unha|cosmét|cosmet', 'acolhedor'),
]
COR_NICHO = [
    (r'barbe', '#B45309'), (r'doce|confeit|bolo', '#DB2777'), (r'pet', '#0F766E'), (r'restaur|comida|hamburg|delivery', '#C2410C'),
    (r'odonto|dent', '#0E7490'), (r'advoc', '#1E3A5F'), (r'contab', '#15803D'), (r'imobili', '#1D4ED8'), (r'academia|pilates|crossfit', '#DC2626'),
    (r'estétic|estetic|salão|salao|cabel|unha|cosmét|cosmet', '#B76E79'), (r'flor', '#BE185D'), (r'ótica|otica', '#334155'), (r'roupa|moda', '#6D28D9'),
]


def achar(lista, texto, padrao):
    for rx, v in lista:
        if re.search(rx, texto or '', re.I):
            return v
    return padrao


def slug(s):
    s = unicodedata.normalize('NFKD', str(s)).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')[:60] or 'empresa'


def escolher_cor(cores):
    """A cor mais viva da marca (ignora branco, preto e cinza)."""
    boas = []
    for c in cores or []:
        m = re.fullmatch(r'#?([0-9a-fA-F]{6})', str(c).strip())
        if not m:
            continue
        h = m.group(1)
        r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
        _, l, s = colorsys.rgb_to_hls(r, g, b)
        if s > 0.25 and 0.12 < l < 0.85:
            boas.append((s * (1 - abs(l - 0.5)), '#' + h.upper()))
    boas.sort(reverse=True)
    return [c for _, c in boas]


def https(u):
    return u if isinstance(u, str) and u.startswith('https://') else ''


def montar(lead, textos):
    d = lead.get('data', lead)
    marca = d.get('marca') or {}
    ident = d.get('identidade') or {}
    nicho = ' '.join([d.get('niche') or '', marca.get('segmento') or ''])
    servico = marca.get('servico') or d.get('service') or 'site'
    if servico not in ('site', 'catalogo', 'app', 'gestao'):
        servico = 'site'  # automação ainda não tem prévia própria: vai como site
    cores = escolher_cor(ident.get('cores'))
    oferta = [str(o) for o in (marca.get('oferta') or []) if o][:8]
    cidade = re.sub(r'/[A-Z]{2}\b', '', d.get('city') or '').strip()

    p = {
        'nome': d.get('name') or 'Sua empresa',
        'cidade': cidade,
        'segmento': marca.get('segmento') or d.get('niche') or '',
        'servico': servico,
        'wa': d.get('wa') or (marca.get('canais') or {}).get('whatsapp') or '',
        'ig': d.get('ig') or '',
        'cor': cores[0] if cores else achar(COR_NICHO, nicho, '#C2410C'),
        'cor2': cores[1] if len(cores) > 1 else '',
        'logo': https(ident.get('logo')),
        'fotos': [f for f in map(https, ident.get('fotos') or []) if f][:5],
        'oferta': oferta,
        # versão básica (o robô deve mandar textos melhores no textos.json)
        'frase': cidade,
        'tag': ' · '.join(x for x in [(d.get('niche') or '').strip().capitalize(), cidade] if x),
        'titulo': f"{marca.get('segmento') or d.get('name')}{' em ' + cidade if cidade else ''}",
        'sub': f"Conheça a {d.get('name')} e fale com a gente pelo WhatsApp.",
        'cta': 'Chamar no WhatsApp',
        'sobre': f"A {d.get('name')} atende{' em ' + cidade if cidade else ''} com cuidado em cada detalhe.",
        'servicos': [[o, ''] for o in oferta[:6]] if servico != 'catalogo' else [],
        'gestaoItens': oferta[:5],
        'produtos': [[o, '', ''] for o in oferta[:9]] if servico == 'catalogo' else [],
        'difs': [],
        'passos': ['Escolha o que precisa', 'Chame no WhatsApp', 'A gente cuida do resto'],
    }
    for k, v in (textos or {}).items():
        if k in ('nome', 'wa', 'ig', 'logo', 'fotos', 'cor', 'cor2', 'servico') and not v:
            continue
        if v not in (None, '', []):
            p[k] = v
    return p


PAGINA = """<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow">
<title>{titulo}</title>
<meta name="description" content="{desc}">
<meta property="og:type" content="website">
<meta property="og:title" content="{titulo}">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="{url}">
{og_img}<meta name="theme-color" content="{cor}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="../_cine/cine.css">
</head>
<body>
<div id="app"></div>
<script id="previa" type="application/json">{dados}</script>
<script src="../_cine/cine.js" defer></script>
</body>
</html>
"""


def main():
    lead = json.load(open(sys.argv[1], encoding='utf-8'))
    textos = json.load(open(sys.argv[2], encoding='utf-8')) if len(sys.argv) > 2 else {}
    pasta_id = slug(lead.get('id') or (lead.get('data') or {}).get('name'))
    dados = montar(lead, textos)
    url = BASE_URL + pasta_id + '/'
    img = dados['fotos'][0] if dados['fotos'] else dados['logo']
    titulo = dados['nome'] + (' · ' + dados['cidade'] if dados['cidade'] else '')
    out = RAIZ / 'p' / pasta_id / 'index.html'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(PAGINA.format(
        titulo=html.escape(titulo), desc=html.escape(str(dados.get('sub') or '')[:160]), url=url, cor=dados['cor'],
        og_img=f'<meta property="og:image" content="{html.escape(img)}">\n' if img else '',
        dados=json.dumps(dados, ensure_ascii=False).replace('</', '<\\/'),
    ), encoding='utf-8')
    print(url)


if __name__ == '__main__':
    main()
