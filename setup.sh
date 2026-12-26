#!/bin/bash

git submodule update --init --recursive

for DOTFILE in .vimrc .tmux.conf .vim .bashrc .bash_profile .gitconfig
do
    echo "Linking $HOME/$DOTFILE..."
    if [ -e $HOME/$DOTFILE ]
    then
	echo "   Moving ${HOME}/${DOTFILE} to ${HOME}/${DOTFILE}_old first"
	    rm -rf ${HOME}/${DOTFILE}_old
        mv $HOME/$DOTFILE ${HOME}/${DOTFILE}_old
    fi
    ln -sf `pwd`/$DOTFILE $HOME/$DOTFILE
done

# Link each skill on its own. ~/.claude/skills can't be a link itself, because Claude Code
# also keeps skills synced from claude.ai in there.
mkdir -p $HOME/.claude/skills
for SKILL in `pwd`/skills/*/
do
    SKILL=${SKILL%/}
    echo "Linking skill $(basename $SKILL)..."
    ln -sfn $SKILL $HOME/.claude/skills/$(basename $SKILL)
done

git config --global alias.co checkout
git config --global alias.br branch
git config --global alias.ci commit
git config --global alias.st status

