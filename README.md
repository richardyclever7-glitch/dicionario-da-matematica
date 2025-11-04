# Dicionário da Matemática

Pacote pronto para hospedar o quiz "Dicionário da Matemática" usando a API da OpenAI.

## Como usar

1. Coloque sua chave da OpenAI em um arquivo `.env`:
```
OPENAI_API_KEY=sk-...
```

2. Instale dependências:
```
npm install
```

3. Rode localmente:
```
npm start
```

4. Suba no GitHub e depois conecte ao Render (ou outro host). No Render, configure `START` como `node server.js` e defina a variável de ambiente `OPENAI_API_KEY`.

