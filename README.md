Andrew's dotfiles, clone recursively and run setup.sh

```bash
git clone --recursive https://github.com/andreweskeclarke/dotfiles.git
cd dotfiles
./setup.sh
```

## Agent skills

Each folder in `skills/` is a skill for Claude Code. `setup.sh` links them into
`~/.claude/skills`, so they work in every project and edits here take effect right away.

- `writeup`: write textbook chapters, papers, reports and updates as web pages, then export them to
  Kindle or PDF

One web page lists every write-up on the machine, at port 8001 on Tailscale. To turn it on, also
after a reboot:

```bash
systemctl --user enable --now "$PWD/skills/writeup/scripts/writeups.service"
```
