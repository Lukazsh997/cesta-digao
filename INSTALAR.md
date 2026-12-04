# Instalar o Cesta Digão em casa

Guia para rodar o sistema no seu computador. Leva uns 5 minutos.

Você precisa do **Docker Desktop** instalado:
[docker.com/products/docker-desktop](https://www.docker.com/products/docker-desktop/) —
tem versão para Windows, Mac e Linux. Instale e abra o programa; ele precisa
estar rodando (o ícone da baleia fica na barra de tarefas).

## Instalar

Abra o terminal (no Windows, o PowerShell) e cole:

```bash
git clone https://github.com/Lukazsh997/cesta-digao.git
cd cesta-digao
docker compose up -d --build
```

Na primeira vez demora alguns minutos, porque ele monta tudo. Depois é
instantâneo.

## Entrar

Abra **http://localhost:3000** no navegador.

O usuário e a senha aparecem no log da primeira execução:

```bash
docker compose logs app
```

Procure o quadro escrito `PRIMEIRO ACESSO`. O login é `admin` e a senha é uma
sequência sorteada. **Anote**, porque ela não aparece de novo.

Se perder a senha:

```bash
docker compose exec app npm run senha -- admin
```

## Usar como aplicativo

No Chrome ou Edge, em `http://localhost:3000`, aparece um ícone de instalar na
barra de endereço. Clicando nele, o sistema vira um aplicativo com janela
própria, sem as abas do navegador.

**No celular não funciona pelo endereço do computador.** O navegador só
permite instalar por `https://`, e `http://192.168...` não serve. Para usar no
celular seria preciso um endereço com certificado — o Rubens pode ajudar nisso
se virar necessidade.

## Comandos do dia a dia

| O quê | Comando |
| --- | --- |
| Ligar | `docker compose up -d` |
| Desligar | `docker compose stop` |
| Ver o log | `docker compose logs -f app` |
| Atualizar para a versão nova | `git pull` e depois `docker compose up -d --build` |

Desligar **não apaga nada**. Os produtos, as fotos e as cestas ficam guardados
num volume do Docker e voltam quando você ligar de novo.

## Backup

Tudo que importa está em um lugar só. Para guardar uma cópia:

```bash
docker run --rm -v cesta-digao_dados:/dados -v "$(pwd)":/saida \
  alpine tar czf /saida/backup-cesta.tar.gz -C /dados .
```

Isso cria um `backup-cesta.tar.gz` na pasta atual, com o banco e as fotos.

## Se algo der errado

**"Cannot connect to the Docker daemon"** — o Docker Desktop não está aberto.
Abra o programa e espere o ícone parar de animar.

**"port is already allocated"** — a porta 3000 já está em uso por outro
programa. Abra o arquivo `docker-compose.yml`, troque `"3000:3000"` por
`"3100:3000"` e rode `docker compose up -d` de novo. O endereço passa a ser
http://localhost:3100.

**A página não abre** — veja se o container está de pé com `docker compose ps`.
Se a coluna de status não disser `running`, rode `docker compose logs app`
para ver o motivo.
