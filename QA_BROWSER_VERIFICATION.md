# Ověření editoru v prohlížeči

## 7. 12. 2026: mobilní šířka 393 px

Ověřený kód: [`7c85652`](https://github.com/cizekanek-cyber/QA-Studio-AI-PRO/commit/7c8565294954c7ad775c9c91ad63edfa59ecff48). Pro [hlavní stránku](https://cizekanek-cyber.github.io/QA-Studio-AI-PRO/) a pět klíčových souborů editoru odpovídaly soubory stažené z Pages přesně tomuto commitu. Funkční test běžel izolovaně v Chromiu s těmito soubory a syntetickými daty.

| Kontrola | Výsledek |
| --- | --- |
| Jedna pracovní plocha | Jeden přehrávač pod bannerem, ovládání ve třech sloupcích a knihovna níž. Bez horizontálního přetečení. |
| Pozadí a postava | Vloženo zelené pozadí a červený PNG objekt s průhledným okolím. Alfa ověřena na obou typech pixelu. |
| Foto → Video → Foto | Stejný přehrávač, panel nástrojů i adresa. Obě vrstvy zůstaly vložené. |
| Export | Kliknutí na export stáhlo přehratelný WebM VP9 1280 × 720. Z videa šel dekódovat snímek s oběma vrstvami. |

Test používal náhradní stav oprávnění pouze uvnitř izolovaného prohlížeče. Nešlo o test konkrétního telefonu, registrace, skutečné licence, 4K, platby ani doručení potvrzení ze Stripe. Ostrý placený start tím není ověřen. Po změně kódu editoru je nutné test zopakovat; samotná změna této dokumentace kód nemění.

Doplňující ověření: 4. 12. 2026 prošel stejný postup se stejnou dvojicí vrstev na 393 a 1440 px pro commit [`9a46dcc`](https://github.com/cizekanek-cyber/QA-Studio-AI-PRO/commit/9a46dcc9aee876726f0d756c37c36ad9d0c4b2c6).

[Release checks](https://github.com/cizekanek-cyber/QA-Studio-AI-PRO/actions/runs/47642556808) · [Pages deployment](https://github.com/cizekanek-cyber/QA-Studio-AI-PRO/actions/runs/47642556104)
