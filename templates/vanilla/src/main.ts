import game from '../game.json'
import { start } from './game'
start(game, (target) => target.append(document.createElement('span')))
