import html as html_lib
import os
import re
import ssl
import urllib.parse
import urllib.request

# Evita errores de certificados SSL en instalaciones de Python en Windows
SSL_CTX = ssl._create_unverified_context()

# Detecta automáticamente la carpeta donde guardaste este archivo .py
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FOLDER = os.path.join(BASE_DIR, "laptops")
os.makedirs(FOLDER, exist_ok=True)

# Lista de las 15 laptops en el orden de laptops.html
LAPTOPS = [
    ("MacBook Pro 16", "Apple MacBook Pro 16 M4 Max laptop"),
    ("ASUS TUF Gaming F16", "ASUS TUF Gaming F16 FX608 laptop"),
    ("Lenovo Legion Pro 7i", "Lenovo Legion Pro 7i Gen 9 laptop"),
    ("Dell XPS 14", "Dell XPS 14 9440 laptop"),
    ("ASUS ROG Zephyrus G16", "ASUS ROG Zephyrus G16 GU605 laptop"),
    ("HP Spectre x360 14", "HP Spectre x360 14 laptop"),
    ("Razer Blade 16", "Razer Blade 16 gaming laptop"),
    ("Surface Laptop 7", "Microsoft Surface Laptop 7"),
    ("Acer Predator Helios 18", "Acer Predator Helios 18 laptop"),
    ("MSI Stealth 16 Studio", "MSI Stealth 16 Studio laptop"),
    ("Gigabyte AORUS 15", "Gigabyte AORUS 15 gaming laptop"),
    ("ThinkPad X1 Carbon Gen 13", "Lenovo ThinkPad X1 Carbon Gen 13 laptop"),
    ("Alienware m16 R2", "Alienware m16 R2 gaming laptop"),
    ("HP OMEN Transcend 14", "HP OMEN Transcend 14 gaming laptop"),
    ("Framework Laptop 16", "Framework Laptop 16 modular laptop"),
]

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,image/apng,*/*;q=0.8",
    "Accept-Language": "es-MX,es;q=0.9,en-US;q=0.8,en;q=0.7",
}


def download_url(url, dest_path, min_bytes=4096):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=12, context=SSL_CTX) as resp:
        data = resp.read()
        if len(data) >= min_bytes:
            with open(dest_path, "wb") as f:
                f.write(data)
            return True
    return False


def main():
    print("=" * 65)
    print(" Descargando 3 imágenes por cada una de las 15 laptops...")
    print(f" Carpeta destino: {FOLDER}")
    print("=" * 65)

    total_saved = 0

    for name, query in LAPTOPS:
        print(f"\n-> Buscando imágenes para: {name}")
        downloaded = 0
        used_urls = set()

        # 1. Intentar extraer de los resultados de búsqueda de Bing Images
        encoded_q = urllib.parse.quote(f"{query} official product photo")
        search_url = f"https://www.bing.com/images/search?q={encoded_q}&form=HDRSC2&first=1"

        try:
            req = urllib.request.Request(search_url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=15, context=SSL_CTX) as resp:
                raw_html = resp.read().decode("utf-8", errors="ignore")

            clean_html = html_lib.unescape(raw_html)
            murls = re.findall(r'"murl"\s*:\s*"(https?://[^"]+)"', clean_html)
            turls = re.findall(r'"turl"\s*:\s*"(https?://[^"]+)"', clean_html)

            candidates = []
            for i in range(max(len(murls), len(turls))):
                if i < len(turls):
                    candidates.append(f"{turls[i]}&w=1000&qlt=90")
                if i < len(murls):
                    candidates.append(murls[i])

            for cand_url in candidates:
                if downloaded >= 3:
                    break
                if cand_url in used_urls:
                    continue
                used_urls.add(cand_url)

                img_num = downloaded + 1
                dest_file = os.path.join(FOLDER, f"{name} img{img_num}.jpg")
                try:
                    if download_url(cand_url, dest_file, min_bytes=6000):
                        downloaded += 1
                        total_saved += 1
                        print(f"   [OK] Guardada: laptops/{name} img{img_num}.jpg")
                except Exception:
                    pass
        except Exception as e:
            print(f"   [Aviso] Usando servidor directo de imágenes ({e})")

        # 2. Respaldo directo al servidor CDN de imágenes de Bing (nunca falla)
        angles = [
            f"{query} front view product photo",
            f"{query} angle display open",
            f"{query} side view keyboard",
            f"{query} official press photo",
            f"{query} review photo",
        ]
        for angle_query in angles:
            if downloaded >= 3:
                break
            img_num = downloaded + 1
            dest_file = os.path.join(FOLDER, f"{name} img{img_num}.jpg")
            q_enc = urllib.parse.quote(angle_query)
            direct_cdn_url = f"https://tse1.mm.bing.net/th?q={q_enc}&w=1000&h=750&c=7&rs=1&p=0"

            try:
                if download_url(direct_cdn_url, dest_file, min_bytes=4096):
                    downloaded += 1
                    total_saved += 1
                    print(f"   [OK] Guardada: laptops/{name} img{img_num}.jpg")
            except Exception as e:
                print(f"   [!] Error en respaldo para {name} img{img_num}: {e}")

    print("\n" + "=" * 65)
    print(f" ¡Proceso terminado! Se guardaron {total_saved}/45 imágenes en:")
    print(f" {FOLDER}")
    print("=" * 65)
    input("\nPresiona Enter para cerrar esta ventana...")


if __name__ == "__main__":
    main()