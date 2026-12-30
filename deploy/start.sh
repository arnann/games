#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
if [ ! -e .env ]; then
  printf '游戏域名（例如 games.example.com）: '
  read -r domain
  case "$domain" in
    ''|*[!a-zA-Z0-9.-]*|.*|*..*|*.) echo '请输入纯域名' >&2; exit 1 ;;
    *.*) ;;
    *) echo '需要完整域名' >&2; exit 1 ;;
  esac
  domain=$(printf '%s' "$domain" | tr '[:upper:]' '[:lower:]')
  echo '请设置站点密码，所有受邀玩家使用账号 player 登录。'
  docker pull caddy:2-alpine
  stty -echo
  trap 'stty echo' EXIT
  printf '站点密码（至少 12 个字符）: '
  IFS= read -r password
  printf '\n再次输入: '
  IFS= read -r repeat
  stty echo
  trap - EXIT
  printf '\n'
  [ "$password" = "$repeat" ] && [ "${#password}" -ge 12 ] || { echo '密码不一致或过短' >&2; exit 1; }
  hash=$(printf '%s' "$password" | docker run --rm -i caddy:2-alpine caddy hash-password --algorithm bcrypt)
  unset password repeat
  umask 077
  printf "GAME_DOMAIN=%s\nSITE_HASH='%s'\n" "$domain" "$hash" > .env
fi
docker compose up -d --build --wait --wait-timeout 120
docker compose ps
