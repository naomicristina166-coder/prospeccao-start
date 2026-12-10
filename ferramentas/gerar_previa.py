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
import colorsys, hashlib, html, json, re, sys, unicodedata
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

# Paletas por ramo: quando a marca não tem cor salva, cada empresa ganha uma cor diferente do ramo dela.
PALETAS = [
    (r'pilates|academia|fisio|funcional|crossfit', ['#7A8B6F', '#B5838D', '#2F5D62', '#C08552', '#5B6C8F', '#9C6644']),
    (r'barbe', ['#8C5A3C', '#1F3A3D', '#A0522D', '#3E4A61', '#6B4E3D', '#B08D57']),
    (r'estétic|estetic|salão|salao|beleza|cabel|unha|spa|mega hair|cílio|cilio', ['#B76E79', '#9B6A8F', '#C9897A', '#8E7DBE', '#A47551', '#7E5A6B']),
    (r'odonto|dent', ['#0E7490', '#2A7F9E', '#3D8B7D', '#4A6FA5', '#5E8B7E']),
    (r'ótica|otica', ['#334155', '#7C5C3B', '#1E5F74', '#8B3A3A', '#4B5D67']),
    (r'imobili|imóve|imove|corretor', ['#1E3A5F', '#7A6A4F', '#2E5E4E', '#5A4A78', '#8C6A4F']),
    (r'doce|confeit|bolo|geladinho|padar|pão|pao', ['#DB2777', '#C2665A', '#8B5E3C', '#B5838D', '#E07A5F', '#9D4E6E']),
    (r'flor', ['#BE185D', '#7A9E7E', '#C9718B', '#8E6C88', '#B5651D']),
    (r'pet|veterin|canin', ['#0F766E', '#E07A5F', '#3D7EA6', '#8A9A5B', '#D4A373']),
    (r'hamburg|burger|restaur|pizza|comida|marmit|lanche|sanduí|sandui|árabe|arabe|frutos do mar', ['#C2410C', '#B91C1C', '#D97706', '#7C2D12', '#3F6212', '#9A3412']),
    (r'celular|assist|eletr|smartphone|iphone', ['#2563EB', '#0F766E', '#7C3AED', '#334155', '#DC2626', '#0891B2']),
    (r'idioma|inglês|ingles|escola', ['#1D4ED8', '#B45309', '#047857', '#7C3AED', '#BE123C']),
    (r'roupa|moda|confec|boutique|lingerie|íntima|intima', ['#6D28D9', '#9D174D', '#44403C', '#B45309', '#0F766E']),
    (r'cosmét|cosmet|perfum|maquiag', ['#BE185D', '#9D4EDD', '#C08552', '#B76E79', '#7E5A6B']),
]
# Ramos de visual mais "forte" pendem pro tema escuro; os delicados, pro creme/cor.
TEMAS = [
    (r'barbe|hamburg|burger|pizza|lanche|sanduí|sandui|celular|assist|eletr', ['noite', 'noite', 'branco', 'creme']),
    (r'doce|confeit|flor|pet|estétic|estetic|salão|salao|beleza|cosmét|cosmet|unha|spa', ['cor', 'creme', 'cor', 'branco']),
    (r'advoc|contab|imobili|ótica|otica|odonto|dent', ['creme', 'branco', 'noite', 'creme']),
]
FONTES_SORTEIO = ['manrope', 'fraunces', 'playfair', 'syne', 'cormorant', 'dmserif', 'outfit']
FONTES_GOOGLE = ['Montserrat', 'Poppins', 'Raleway', 'Lato', 'Playfair Display', 'Roboto', 'Open Sans', 'Oswald', 'Nunito',
                 'Quicksand', 'Cormorant Garamond', 'Josefin Sans', 'Bebas Neue', 'Libre Baskerville', 'Merriweather', 'Lora',
                 'Cinzel', 'Abril Fatface', 'Great Vibes', 'Dancing Script', 'Fraunces', 'Archivo', 'Manrope', 'Inter', 'Work Sans',
                 'Rubik', 'Mulish', 'Barlow', 'DM Sans', 'DM Serif Display', 'Sora', 'Outfit', 'Prata', 'Marcellus', 'Italiana']


def sorteio(chave, opcoes, sal=''):
    h = int(hashlib.md5((sal + chave).encode()).hexdigest(), 16)
    return opcoes[h % len(opcoes)]


def fonte_da_marca(txt):
    t = (txt or '').lower()
    for f in FONTES_GOOGLE:
        if f.lower() in t and f not in ('Inter', 'Roboto', 'Open Sans', 'Lato', 'Archivo'):  # fontes de texto comum não dão personalidade
            return f
    return ''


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
        if s > 0.2 and 0.06 < l < 0.9:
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
    chave = str(lead.get('id') or d.get('name') or '')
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
        'cor': cores[0] if cores else sorteio(chave, achar(PALETAS, nicho, ['#9A6B3A', '#2F5D62', '#6D28D9', '#B91C1C', '#0F766E'])),
        'cor2': cores[1] if len(cores) > 1 else '',
        'corDaMarca': bool(cores),
        'tema': 'noite' if ident.get('logoEscura') else sorteio(chave, achar(TEMAS, nicho, ['creme', 'noite', 'cor', 'branco']), 't'),
        'hero': sorteio(chave, ['centro', 'esquerda'], 'h'),
        'fonte': sorteio(chave, FONTES_SORTEIO, 'f'),
        'fonteMarca': fonte_da_marca(ident.get('fontes')),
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
        if k in ('nome', 'wa', 'ig', 'logo', 'fotos', 'cor', 'cor2', 'servico', 'tema', 'hero', 'fonte') and not v:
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
