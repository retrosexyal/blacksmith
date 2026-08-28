import type { Material, Weapon } from './types';

export const materials: Material[] = [
  { id: 'iron', unlock: 0, reward: 1, colors: ['#e8edf0', '#6b747e'], glow: '#edf7ff' },
  { id: 'steel', unlock: 3, reward: 1.25, colors: ['#f7fbff', '#8493a7'], glow: '#a9d5ff' },
  { id: 'silver', unlock: 8, reward: 1.55, colors: ['#ffffff', '#9bb7ce'], glow: '#b9efff' },
  { id: 'obsidian', unlock: 14, reward: 1.9, colors: ['#6d4a83', '#17131d'], glow: '#c761ff' },
  { id: 'mithril', unlock: 21, reward: 2.35, colors: ['#b9fff0', '#3f8d91'], glow: '#75ffe4' },
  { id: 'dragonsteel', unlock: 30, reward: 3, colors: ['#ffd080', '#7b1d17'], glow: '#ff5a25' },
];

export const weapons: Weapon[] = [
  { id: 'sword', icon: '⚔' }, { id: 'axe', icon: '◆' }, { id: 'dagger', icon: '†' },
  { id: 'hammer', icon: '▰' }, { id: 'shield', icon: '⬟' }, { id: 'spear', icon: '↟' },
];

export const upgradeCosts = [120, 280, 560, 950, 1500];
