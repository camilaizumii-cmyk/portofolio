"""Saves a still of every Vimeo video used on the site, so it shows before the player has loaded.
Run by .github/workflows/posters.yml whenever projetos.json or playground.json changes."""
import json, os, re, urllib.parse, urllib.request

SITE = 'https://camilaizumii-cmyk.github.io/'  # Vimeo checks this for videos restricted to the site
OUT = 'assets/posters'

def get(url):
    req = urllib.request.Request(url, headers={'Referer': SITE, 'User-Agent': 'portfolio-posters'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read()

videos = {}
for name in ('projetos.json', 'playground.json'):
    for vid, secret in re.findall(r'vimeo\.com/(?:video/)?(\d+)(?:(?:/|\?h=)(\w+))?', open(name, encoding='utf-8').read()):
        videos[vid] = secret or videos.get(vid, '')

os.makedirs(OUT, exist_ok=True)
for vid, secret in videos.items():
    path = f'{OUT}/{vid}.jpg'
    if os.path.exists(path):
        continue
    try:
        video = f'https://vimeo.com/{vid}' + (f'/{secret}' if secret else '')
        info = json.loads(get('https://vimeo.com/api/oembed.json?width=1280&url=' + urllib.parse.quote(video, safe='')))
        data = get(info['thumbnail_url'])
        with open(path, 'wb') as f:
            f.write(data)
        print('saved', path, len(data) // 1024, 'KB')
    except Exception as error:  # one unavailable video must not stop the others
        print('::warning::no still for', vid, error)

for name in os.listdir(OUT):  # stills of videos that left the site are deleted
    if name.endswith('.jpg') and name[:-4] not in videos:
        os.remove(f'{OUT}/{name}')
        print('removed', name)

with open(f'{OUT}/index.json', 'w') as f:
    json.dump({v: f'{OUT}/{v}.jpg' for v in sorted(videos) if os.path.exists(f'{OUT}/{v}.jpg')}, f, indent=2)
    f.write('\n')
