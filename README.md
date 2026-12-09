# Alice in OLM Land

Site do musical Alice no País das Maravilhas da escola: decorar falas, ranking, badges e pôster em quebra-cabeça.

- Front: React + Vite, publicado no GitHub Pages
- Backend: Supabase (login Google só @olmrio.com, perguntas, pontos, ranking e badges calculados no banco)

## Trocar o roteiro
As falas ficam na tabela `script_lines` (id em ordem de cena, `character_id`, `line`). Os personagens ficam em `characters`.

## Fotos e pôster
- Fotos dos personagens: `public/personagens/<id>.jpg` (ex.: `alice.jpg`, `coelho.jpg`, `chapeleiro.jpg`, `lebre.jpg`, `gato.jpg`, `rainha.jpg`, `rei.jpg`, `lagarta.jpg`, `dorminhoco.jpg`). Sem foto, aparece o emoji.
- Pôster do quebra-cabeça: `public/poster.jpg` (proporção 3:4). Sem ele, aparece o pôster de exemplo.

## Rodar local
```
npm install
npm run dev
```
