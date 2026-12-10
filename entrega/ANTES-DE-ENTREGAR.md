# Antes de entregar o pendrive

Três minutos de preparo. Este arquivo **não vai** junto para o colega —
apague da cópia que você entregar.

## 1. Defina a senha

Abra o arquivo `configuracao.env` com o Bloco de Notas e preencha:

```
ADMIN_LOGIN=admin
ADMIN_SENHA=a-senha-que-voce-escolher
```

Se `ADMIN_SENHA` ficar em branco, o sistema sorteia uma e só mostra no log.
Seu colega não vai achar, e não vai conseguir entrar.

Anote o login e a senha num papel, ou mande por mensagem. **Não deixe num
arquivo de texto dentro do pendrive** junto com o sistema.

## 2. Teste uma vez, na sua máquina

Vale a pena, porque é mais fácil descobrir um problema aqui do que na casa
dele:

1. Copie a pasta para a Área de Trabalho
2. Rode o `INICIAR.bat`
3. Entre com o login e a senha que você definiu
4. Cadastre um produto com foto e monte uma cesta

Deu certo? Então desfaça o teste, para ele não receber seus dados:

```
docker compose down -v
docker image rm cesta-digao:entrega
```

O `-v` apaga o volume com o banco e as fotos. Sem ele, seus produtos de teste
ficariam na máquina — mas não no pendrive, porque o volume vive no Docker, não
na pasta.

## 3. Copie para o pendrive

A pasta inteira, **menos este arquivo**. O que vai:

```
imagem.tar.gz      o sistema em si
docker-compose.yml
configuracao.env   já com a senha preenchida
INICIAR.bat        PARAR.bat          (Windows)
iniciar.command    parar.command      (Mac e Linux)
LEIA-ME.txt        instruções para ele
```

## 4. O que dizer para ele

Que precisa instalar o Docker Desktop antes, e que o resto está no
`LEIA-ME.txt`. O login e a senha, por fora.

## Observações

**A imagem é para PC comum (Intel ou AMD).** Se ele usa Mac com chip M1, M2
ou mais novo, peça outra versão: a arquitetura é diferente.

**Os dados ficam na máquina dele, não no pendrive.** O Docker guarda num
volume próprio. Copiar a pasta de novo não leva os produtos dele junto, e
formatar o pendrive não apaga nada.

**Backup, se ele precisar um dia:**

```
docker run --rm -v cesta-digao_dados:/dados -v "%cd%":/saida alpine ^
  tar czf /saida/backup-cesta.tar.gz -C /dados .
```
