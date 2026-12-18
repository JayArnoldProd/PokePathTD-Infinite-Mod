import { routeData } from '../data/routeData.js';
import { PlacementTile } from '../component/PlacementTile.js';
import { Tower } from '../component/Tower.js';
import { Element } from '../../utils/Element.js';
import { Enemy } from '../component/Enemy.js';
import { text } from '../../file/text.js'
import { saveData } from '../../file/data.js';
import { playMusic, playSound } from '../../file/audio.js';
import { enemyData as e } from '../data/enemyData.js';
import { LinkBeam, SpikeZone } from '../component/Tower.js';
import { pokemonData } from '../data/pokemonData.js';
import { Piece } from '../component/Piece.js';

// ENDLESS MODE: Boss list for multi-boss spawns
const BOSS_KEYS = Object.fromEntries(Object.values(routeData).map(route => [
	route.id, (route.waves[100] || route.waves[1])?.preview?.[0]?.id,
]));

export class Area {
	constructor(main, areaData) {
		this.main = main;
		this.map;
		this.weather = false;
		this.imposedWeather = false;
		this.enemyWeather = false;
		this.isCustom = false;
		this.customData = {}
		this.addTiles = [0, 0, 0, 0];

		this.autoWave = false;
		this.repeat = false;
		this.mirrorWM = false;
		this.routeNumber = areaData.routeNumber;
		this.routeWaves = areaData.routeWaves;

		this.waveNumber;
		this.waveActive;

		this.enemies = [];
        this.orbitalEnemyGrid = new Map();
        this.orbitalEnemyGridBuckets = [];
        this.orbitalEnemyGridBucketCount = 0;
        this.orbitalEnemyGridCellSize = 64;
        this.orbitalEnemyGridMaxRadius = 0;
        this.orbitalEnemyGridReady = false;

		this._spawnQueue = [];  // MOD: Deferred enemy spawning for performance
		this._spawnElapsed = 0; // MOD: Time elapsed since wave start (for deferred spawning)
		this.waves = [];
		this.waypoints = [];
		this.placementTiles = [];
		this.placementTile2D = [];
		this.towers = [];
        this.doubleTeamClones = [];
		this.chessPieces = [];
		this.linkBeams = [];
		this.spikeZones = [];
        this.snowscapeZones = [];

		this.hitsReceived = 0;
		this.defeatedEnemiesWave = 0;
		this.defeatedEnemiesWaveByUB = 0;
		this.totalDamageDealt = 0;
		this.totalTrueDamageDealt = 0;
		this.shellBellWaveUsed = false;
		this.sturdyUsed = false;
		this.iceBodyActivated = false;
		this.clefairyDollUsed = false;
		this.leftoversWaveUsed = false;
		this.healUsed = {};
		this.heartScale = 0;
		this.roomService = 0;
        this.playerHealed = false;
		this.moxieUsers = {};
		this.speedBoostUsers = {};
		this.focusEnergyUsers = {};
		this.bulkUpUsers = {};
		this.meteorMashUsers = {};
		this.usedBell = false;
		this.extraBell = false;
		this.honeyGather = 0;
		this.rivalryAmount = 0;
		this.pendingHeal = 0;
		this.anchorShot = false;

		this.shellSmashActive = false;
		this.unnerve = false;
		this.harvest = false;
		this.cloudNine = false;
		this.victoryStar = false;
		this.swordsDance = false;
		this.heartOfSteel = false;
		this.solarPower = false;
		this.magmaStorm = false;
		this.hugePower = false;
		this.pixilate = false;
		this.sacredSword = false;
		this.iceBody = false;
		this.sturdy = false;
		this.helpingHand = 0;
		this.heavyMetal = false;
		this.anchorShot = false;
		this.activePieces = 0;

		this.inChallenge = false;
		this.music;

		// MOD: Endless mode flag
		this.endlessMode = false;

		// MOD: Expose this Area on main before loadArea() so Tower constructors
		// can access this.main.area (needed for tower redeployment from save)
		this.main.area = this;

		this.loadArea(areaData.routeNumber);
		this.goldWave = 0;

		this.waveStartTime = null;
	this.waveElapsedTime = 0;
		this.stallTriggeredForDeath = new Set();
	}

	getSaveData() {
		return {
			routeNumber: this.routeNumber,
			routeWaves: this.routeWaves,
			endlessMode: this.endlessMode, // Save endless state
		};
	}

    rebuildOrbitalEnemyGrid() {
        const grid = this.orbitalEnemyGrid;
        const buckets = this.orbitalEnemyGridBuckets;
        const cellSize = this.orbitalEnemyGridCellSize;

        for (let i = 0; i < this.orbitalEnemyGridBucketCount; i++) {
            buckets[i].length = 0;
        }
        grid.clear();
        this.orbitalEnemyGridBucketCount = 0;
        this.orbitalEnemyGridMaxRadius = 0;

        const addToGrid = enemy => {
            if (!enemy?.center) return;

            const cellX = Math.floor(enemy.center.x / cellSize);
            const cellY = Math.floor(enemy.center.y / cellSize);
            const key = `${cellX},${cellY}`;
            let bucket = grid.get(key);

            if (!bucket) {
                bucket = buckets[this.orbitalEnemyGridBucketCount];
                if (!bucket) bucket = buckets[this.orbitalEnemyGridBucketCount] = [];
                this.orbitalEnemyGridBucketCount++;
                grid.set(key, bucket);
            }

            bucket.push(enemy);
            this.orbitalEnemyGridMaxRadius = Math.max(
                this.orbitalEnemyGridMaxRadius,
                enemy.radius ?? 8
            );
        };

        for (const enemy of this.enemies) addToGrid(enemy);

        if (this.waveActive) {
            for (const tower of this.towers) {
                if (tower.ability?.id !== 'squishyToy') continue;
                addToGrid(tower.getSquishyToyTarget?.());
            }
        }

        this.orbitalEnemyGridReady = true;
    }

    collectOrbitalEnemyCandidates(x, y, radius, candidates) {
        candidates.length = 0;
        if (!this.orbitalEnemyGridReady) return false;

        const cellSize = this.orbitalEnemyGridCellSize;
        const minCellX = Math.floor((x - radius) / cellSize);
        const maxCellX = Math.floor((x + radius) / cellSize);
        const minCellY = Math.floor((y - radius) / cellSize);
        const maxCellY = Math.floor((y + radius) / cellSize);

        for (let cellY = minCellY; cellY <= maxCellY; cellY++) {
            for (let cellX = minCellX; cellX <= maxCellX; cellX++) {
                const bucket = this.orbitalEnemyGrid.get(`${cellX},${cellY}`);
                if (!bucket) continue;
                for (const enemy of bucket) candidates.push(enemy);
            }
        }

        return true;
    }

	checkWeather() {
		const previousWeather = this.weather;

		this.addTiles = [0, 0, 0, 0];
		this.cloudNine = false;
		this.pixilate = false;
		this.victoryStar = false;
		this.unnerve = false;
		this.hugePower = false;
		this.magmaStorm = false;
		this.harvest = false;
		this.swordsDance = false;
		this.sacredSword = false;
		this.heartOfSteel = false;
		this.solarPower = false;
		this.iceBody = false;
		this.sturdy = false;
		this.helpingHand = 0;
		this.rivalryAmount = 0;
		this.roomServiceActive = false;
		this.prepareThunderStorm = null;
		this.prepareSandAvalanche = null;

		this.towers.forEach(t => { 
			if (t.ability.id == 'cloudNine') this.cloudNine = true; 
			if (t.ability.id == 'pixilate') this.pixilate = t; 
			if (t.ability.id == 'helpingHand') this.helpingHand++; 
			if (t.ability.id == 'victoryStar') this.victoryStar = true; 
			if (t.ability.id == 'swordsDance') this.swordsDance = true; 
			if (t.ability.id == 'sacredSword') this.sacredSword = true; 
			if (t.ability.id == 'heartOfSteel') this.heartOfSteel = true; 
			if (t.ability.id == 'solarPower') this.solarPower = true; 
			if (t.ability.id == 'unnerve') this.unnerve = true;
			if (t.ability.id == 'hugePower') this.hugePower = true;
			if (t.ability.id == 'sturdy') this.sturdy = true;
			if (t.ability.id == 'iceBody') this.iceBody = true;
			if (t.ability.id == 'harvest') this.harvest = true;
			if (t.ability.id == 'magmaStorm') this.magmaStorm = t;
			if (t?.pokemon?.item?.id == 'roomService') this.roomServiceActive = true;
			if (['rivalryPower', 'rivalrySpeed'].includes(t.ability.id)) this.rivalryAmount++;

			if (!t.isPassenger) {
				if (t.ability.id == 'grassPlatform') this.addTiles[1]++;
				if (t.ability.id == 'icePlatform') this.addTiles[2]++;
                if (t.ability.id == 'mountainPlatform') this.addTiles[3]++;
			}
		});

		this.weather = (this.imposedWeather) ? this.map.weather : false;
		this.weather = (this.enemyWeather) ? this.enemyWeather : this.weather;
		this.weatherBy = null;

		this.towers.forEach(t => { 
            if ((t.ability.id == 'drizzle' || t.ability.id == 'berserkMega' || t.ability.id == 'originPulseMega' || t.pokemon?.item?.id == 'dampRock') && !this.imposedWeather) this.weather = 'rain';
			if ((['sandStream', 'sandStreamMegaTyranitar', 'sandStreamTyranitar'].includes(t.ability.id) || t.pokemon?.item?.id == 'smoothRock') && !this.imposedWeather) {
				this.weather = 'sandstorm';
				this.weatherBy = t.pokemon;
			}
			if ((t.ability.id == 'snowWarning' || t.pokemon?.item?.id == 'icyRock') && !this.imposedWeather) this.weather = 'hail';
            if ((t.pokemon?.item?.id == 'heatRockWeather' || t.ability.id == 'drought' || t.ability.id == 'burnNerf' || t.ability.id == 'precipiceBladesMega') && !this.imposedWeather) this.weather = 'harshSunlight';
			if (t.ability.id == 'wildboltStorm') this.prepareThunderStorm = t.pokemon;  
			if (t.ability.id == 'sandsearStorm') this.prepareSandAvalanche = t.pokemon;  
			if (t.ability.id == 'bleakwindStorm' && !this.imposedWeather) this.weather = 'strongWinds'
		});

		if (['rain', 'heavyRain'].includes(this.weather) && this.prepareThunderStorm != null) {
			this.weather = 'thunderStorm';
			this.weatherBy = this.prepareThunderStorm;
		}

		if (['sandstorm'].includes(this.weather) && this.prepareSandAvalanche != null) {
			this.weather = 'sandAvalanche';
			this.weatherBy = this.prepareSandAvalanche;
		}

		if (this.weather && this.pixilate) {
			this.weather = 'starryNight';
			this.weatherBy = this.pixilate;
		}
		this.main.UI.displayWeather();

		if (previousWeather !== this.weather) this.towers.forEach(t => t.updateOrbitalSpeed?.());

		if (this.map.id === 35) this.updateChessPieces()
	}

	ensureRouteProgress(routeNumber) {
		const routeIds = Object.values(routeData)
			.map(route => route?.id)
			.filter(id => Number.isInteger(id));
		const maxRouteId = Math.max(routeNumber, ...routeIds);

		while (this.routeWaves.length <= maxRouteId) this.routeWaves.push(1);
		while (this.main.player.health.length <= maxRouteId) this.main.player.health.push(14);
		while (this.main.player.records.length <= maxRouteId) this.main.player.records.push(0);

		const currentWave = Number(this.routeWaves[routeNumber]);
		if (!Number.isFinite(currentWave) || currentWave < 1) this.routeWaves[routeNumber] = 1;

		const currentHealth = Number(this.main.player.health[routeNumber]);
		if (!Number.isFinite(currentHealth) || currentHealth < 0) this.main.player.health[routeNumber] = 14;

		const currentRecord = Number(this.main.player.records[routeNumber]);
		if (!Number.isFinite(currentRecord) || currentRecord < 0) this.main.player.records[routeNumber] = 0;
	}

	resetWaveRuntime(clearTowerEffects = true) {
		this.waveActive = false;
		this.enemies = [];
		this._spawnQueue = [];
		this._spawnElapsed = 0;
		this._spawnBaseSpeed = 0;
		this.waveStartTime = null;
		this.waveElapsedTime = 0;
		this.stallTriggeredForDeath = new Set();
		this.goldWave = 0;
		this.hitsReceived = 0;
		this.defeatedEnemiesWave = 0;
		this.defeatedEnemiesWaveByUB = 0;
		this.totalDamageDealt = 0;
		this.totalTrueDamageDealt = 0;
		this.shellBellWaveUsed = false;
		this.sturdyUsed = false;
		this.iceBodyActivated = false;
		this.clefairyDollUsed = false;
		this.leftoversWaveUsed = false;
		this.healUsed = {};
		this.heartScale = 0;
		this.roomService = 0;
        this.playerHealed = false;
		this.shellSmashActive = false;
		this.linkBeams = [];
		this.moxieUsers = {};
		this.speedBoostUsers = {};
		this.focusEnergyUsers = {};
		this.bulkUpUsers = {};
		this.meteorMashUsers = {};
		this.pendingHeal = 0;
		this.anchorShot = false;

		if (!clearTowerEffects || !Array.isArray(this.towers)) return;
		this.towers.forEach(tower => {
			tower.projectiles = [];
			tower.beams = [];
			tower.target = null;
			tower.cadence = 0;
		});
	}


	getWindFactorAt(x, y, dx) {
	    if (!Array.isArray(this.windTiles2D) || this.windTiles2D.length === 0) return 1;
	    if (!dx) return 1;

	    const col = Math.floor(x / 24);
	    const row = Math.floor(y / 24);

	    const tileRow = this.windTiles2D[row];
	    if (!tileRow) return 1;
	    const tileValue = tileRow[col];
	    if (tileValue !== 8) return 1;

	    return dx > 0 ? 2 : 0.6;
	}

	getSlowFactorAt(x, y) {
	    if (!Array.isArray(this.slowTiles2D) || this.slowTiles2D.length === 0) return 1;

	    const col = Math.floor(x / 24);
	    const row = Math.floor(y / 24);

	    const tileRow = this.slowTiles2D[row];
	    if (!tileRow) return 1;
	    const tileValue = tileRow[col];
	    if (tileValue !== 7) return 1;
	    return 0.3
	}

	getSpikeZoneSlowFactorAt(x, y) {
	    if (!Array.isArray(this.spikeZones) || this.spikeZones.length === 0) return 1;

	    let factor = 1;
	    for (const sz of this.spikeZones) {
	        if (!sz || !sz.active || !sz.slow) continue;

	        const dx = x - sz.x;
	        const dy = y - sz.y;
	        if (Math.hypot(dx, dy) > sz.radius) continue;

	        const szFactor = sz.slowFactor ?? 0.5;
	        if (szFactor < factor) factor = szFactor;
        }
        return factor;
    }

    getSnowscapeSlowFactorAt(x, y) {
        if (!Array.isArray(this.snowscapeZones) || this.snowscapeZones.length === 0) return 1;

        let factor = 1;
        for (const zone of this.snowscapeZones) {
            if (!zone?.active) continue;
            if (!this.towers.includes(zone.tower)) continue;

            const dx = x - zone.x;
            const dy = y - zone.y;
            if (Math.hypot(dx, dy) > zone.radius) continue;

            factor = Math.min(factor, 0.7);
	    }
	    return factor;
	}

	loadArea(routeNumber, wave, keepTowers = false, challenge = false, custom = false, customData = {}) {
		this.towers?.forEach(tower => {
			tower.mimikyuSecretReady = false;
		});

		this.repeat = false;
		this.mirrorWM = false;
		this.isCustom = custom;
		this.customData = customData;
		this.main.UI.waveSelectorBlock.style.background = 'revert-layer';
		this.main.UI.waveSelectorBlock.style.boxShadow = 'revert-layer';
		this.main.UI.waveSelectorMirror.style.background = 'revert-layer';
		this.main.UI.waveSelectorMirror.style.boxShadow = 'revert-layer';
		this.weather = false;
		this.imposedWeather = false;
		this.enemyWeather = false;
		this.autoWave = false;
		this.usedBell = false;
		this.extraBell = false;
		this.heavyMetal = false;
		this.honeyGather = 0;
		this.rivalryAmount = 0;
		this.pendingHeal = 0;
		this.anchorShot = false;

		this.activePieces = 0;
		this.addTiles = [0, 0, 0, 0];
		this.main.UI.autoWave.style.background = 'revert-layer';
		this.resetWaveRuntime();

		if (challenge) {
			this.inChallenge = challenge;
		} else this.inChallenge = false;

		// MOD: Save tile positions before clearing so we can redeploy after tiles are rebuilt
		const savedTilePositions = new Map();
		if (!keepTowers) {
			this.main.UI.tilesCountNum = [0, 0, 0, 0];
			const teamCopy = [...this.main.team.pokemon];

			for (const pokemon of teamCopy) {
				// MOD: Remember saved tilePosition before clearing
				if (pokemon.tilePosition >= 0) {
					savedTilePositions.set(pokemon, pokemon.tilePosition);
				}
				if (pokemon.isDeployed) {
					pokemon.isDeployed = false;
					pokemon.tilePosition = -1;
					const index = this.main.area.towers.findIndex(tower => tower.pokemon === pokemon);
					if (index !== -1) {
						this.main.area.towers[index].tile.tower = false;
						this.main.area.towers.splice(index, 1);
					}
				}
			}
		}

		if (wave != undefined) this.routeWaves[routeNumber] = wave;

		this.routeNumber = routeNumber;
		this.map = routeData[routeNumber];
		this.ensureRouteProgress(routeNumber);
		this.waveNumber = this.routeWaves[routeNumber];

		// MOD: Set endless mode flag if wave > 100 OR player has reached past 100 on this route
		// Never enable endless mode during Challenge runs — challenges must end at wave 100
		this.endlessMode = !this.inChallenge && (this.waveNumber > 100 || (this.main.player.records[routeNumber] || 0) > 100);

		if (this.waveNumber === null) this.waveNumber = 1;

		if (this.map?.weather) {
			this.imposedWeather = true;
			this.weather = this.map.weather;
		}

		if (!keepTowers) {
			this.placementTiles = [];
			this.placementTile2D = [];
			this.windTiles2D = [];
			this.slowTiles2D = [];

			this.waves = this.map.waves;
			this.waypoints = this.map.waypoints;

			const tileColumns = this.map.xl ? 60 : this.map.xlh ? 90 : 30;

			this.main.game.resizeCanvas(!!this.map.xl, !!this.map.xlv, !!this.map.xlh);

			for (let i = 0; i < this.map.placementTile.length; i += tileColumns) {
			    this.placementTile2D.push(this.map.placementTile.slice(i, i + tileColumns))
			}

			if (Array.isArray(this.map.windTiles)) {
			    for (let i = 0; i < this.map.windTiles.length; i += tileColumns) {
			        this.windTiles2D.push(this.map.windTiles.slice(i, i + tileColumns))
			    }
			}

			if (Array.isArray(this.map.slowTiles)) {
			    for (let i = 0; i < this.map.slowTiles.length; i += tileColumns) {
			        this.slowTiles2D.push(this.map.slowTiles.slice(i, i + tileColumns))
			    }
			}

			let counter = 0;
			this.placementTile2D.forEach((row, y) => {
			    row.forEach((symbol, x) => {
			        if (symbol !== 0) {
			            this.placementTiles.push(
				new PlacementTile(this.main, x * 24, y * 24, this.main.game.ctx, symbol, counter)
			            )
			            counter++;
			        }
			    })
			})

			this.chessPieces = [];
		this.linkBeams = [];
		this.spikeZones = [];

			if (Array.isArray(this.map.chessTiles)) {
			    const chessPiecesData = {
			        h: pokemonData['kingdra'],
			        q: pokemonData['vespiquen'],
			        b: pokemonData['bisharp'],
			        k: pokemonData['kingambit'],
			        p: pokemonData['pawniard'],
			        t: pokemonData['stakataka']
			    };

			    const chessTile2D = [];

			    for (let i = 0; i < this.map.chessTiles.length; i += tileColumns) {
			        chessTile2D.push(this.map.chessTiles.slice(i, i + tileColumns));
			    }

			    chessTile2D.forEach((row, y) => {
			        row.forEach((symbol, x) => {

			            if (typeof symbol !== 'string') return;

			            const pieceType = symbol.charAt(0);

			            const pokemon = chessPiecesData[pieceType];

			            if (!pokemon) return;

			            const chessTile = {
			                id: `chess-${x}-${y}`,
			                land: 1,
			                position: {
			                    x: x * 24,
			                    y: y * 24
			                },
			                size: 24,
			                center: {
			                    x: x * 24 + 12,
			                    y: y * 24 + 12
			                },
			                tower: false,
			                passenger: false
			            };

			            const piece = new Piece(
			                this.main,
			                x * 24,
			                y * 24,
			                this.main.game.ctx,
			                pokemon,
			                chessTile
			            );

			            piece.chessType = symbol;

			            this.chessPieces.push(piece);
			        });
			    });
			}
		}

		this.enemies = [];
		this.main.game.canvasBackground.src = this.map.background;
		if (this.map.id == 29 && this.main.player.secrets.klefki) this.main.game.canvasBackground.src = './src/assets/images/maps/8-1bis.png';
		if (this.map.id == 39 && this.main.player.secretItems.beedrillite) this.main.game.canvasBackground.src = './src/assets/images/maps/9-2bis.png';
		if (this.map.id == 6 && this.main.player.secretItems.gengarite) this.main.game.canvasBackground.src = './src/assets/images/maps/3-1bis.png';

		if (this.map.effect != null) {
			this.main.game.canvasEffect.src = this.map.effect;
			this.main.game.effectEnabled = true;
		} else {
			this.main.game.effectEnabled = false;
		}

		this.hitsReceived = 0;
		this.defeatedEnemiesWave = 0;
		this.defeatedEnemiesWaveByUB = 0;
		this.totalDamageDealt = 0;
		this.totalTrueDamageDealt = 0;
		this.shellBellWaveUsed = false;
		this.sturdyUsed = false;
		this.iceBodyActivated = false;
		this.clefairyDollUsed = false;
		this.leftoversWaveUsed = false;
		this.healUsed = {};
		this.moxieUsers = {};
		this.speedBoostUsers = {};
		this.focusEnergyUsers = {};
		this.bulkUpUsers = {};
		this.meteorMashUsers = {};
		this.main.UI.refreshDamageDealt(true);
		if (this.main.area === this) this.checkWeather();
		this.music = this.map.music;
		playMusic(this.music.song);

		// MOD: Redeploy towers from saved tile positions after area load
		if (!keepTowers && savedTilePositions.size > 0 && this.placementTiles.length > 0) {
			for (const [pokemon, tilePos] of savedTilePositions) {
				if (tilePos < 0 || tilePos >= this.placementTiles.length) continue;
				const tile = this.placementTiles[tilePos];
				if (!tile || tile.tower) continue;  // tile occupied or invalid
				// Check if pokemon can be placed on this tile type
				if (!pokemon.tiles.includes(tile.land) &&
					!(pokemon?.item?.id == 'airBalloon' && tile.land == 4) &&
					!(pokemon?.item?.id == 'heavyDutyBoots' && tile.land == 2) &&
					!(pokemon?.item?.id == 'assaultVest' && tile.land == 2) &&
					!(pokemon?.item?.id == 'dampMulch' && tile.land == 1)
				) continue;
				// Deploy the tower
				tile.tower = pokemon;
				this.towers.push(
					new Tower(this.main, tile.position.x, tile.position.y, this.main.game.ctx, pokemon, tile)
				);
				pokemon.tilePosition = tilePos;
				pokemon.isDeployed = true;
				this.main.UI.tilesCountNum[tile.land - 1]++;
			}
			this.recalculateAuras();
			this.checkWeather();
			// Defer UI update â€" during constructor, UI.update() may reference
			// properties not yet initialized. Main.js calls UI.update() after all
			// constructors complete (Main.js line 86).
		}
	}

	newWave() {
		if (this.main.area.waveActive) return;
		this.goldWave = 0;
		this._spawnQueue = [];  // MOD: Clear deferred spawn queue
		this._spawnElapsed = 0;
		this.main.UI.waveIncomeState.waveEarned = 0;
		this.usedBell = false;
		this.extraBell = false;
		this.heavyMetal = false;
		this.honeyGather = 0;
		this.pendingHeal = 0;
		this.anchorShot = false;
        [...this.towers, ...this.doubleTeamClones].forEach(tower => {
            tower.resetMeloettaRhythmChangeForWave?.();
            tower.resetBlueFlareBonusesForWave?.();
            tower.resetStatusChargeForWave?.();
        });

		playSound('select', 'ui');

		this.hitsReceived = 0;
		this.defeatedEnemiesWave = 0;
		this.defeatedEnemiesWaveByUB = 0;
		this.defeatedEnemiesWave = 0;
		this.defeatedEnemiesWaveByUB = 0;
		this.totalDamageDealt = 0;
		this.totalTrueDamageDealt = 0;
		this.shellBellWaveUsed = false;
		this.sturdyUsed = false;
		this.iceBodyActivated = false;
		this.sturdyUsed = false;
		this.iceBodyActivated = false;
		this.clefairyDollUsed = false;
		this.leftoversWaveUsed = false;
		this.heartScale = 0;
		this.roomService = 0;
        this.playerHealed = false;
		this.shellSmashActive = false;
		this.healUsed = {};
		this.moxieUsers = {};
		this.speedBoostUsers = {};
		this.focusEnergyUsers = {};
		this.bulkUpUsers = {};
		this.meteorMashUsers = {};

		this.main.UI.refreshDamageDealt();

		this.waveStartTime = performance.now();
        this.waveElapsedTime = 0;
		this.stallTriggeredForDeath = new Set();

		this.waveActive = true;
		this.stallTriggeredForDeath.clear();

		this.spawnEnemies();
		this.main.UI.update();

		if (this.map.id == 29 && this.waveNumber === 100) this.main.player.getHealed(14);
        if (this.map.id == 35) this.updateChessPieces();

		this.towers.forEach(t => {
			t.incenseBuff = 0;
			t.incenseTimer = 0;
			t.slowStartTimer = 0;
			t.lightningRodCharge = 0;
			t.healUsed = false;
			t.shiftGearSpeed = 0;
			t.bulkUpStop = false;
			t.bulkUpTimer = 0;
			t.bulkUpPower = 0;
			t.meteorMashCount = 0;
			t.laundryStacks = 0;
			t.luckyPunchStack = 0;
			t.luckyPunchTimer = 0;

			if (t.ability?.id == 'shellSmash' && this.main.player.health[this.routeNumber] > 1) {
				playSound('hit2', 'effect');
				this.shellSmashActive = true;
				this.main.player.getDamaged(1);
				this.hitsReceived++;
			}

			if (t.ability?.id == 'shiftGear') {
				t.shiftGearSpeed = 0;
				t.projectiles.forEach(proj => {
	                proj.angularSpeed = 0;
	            })
			}

			if (t.ability?.id == 'gluttony') {
				this.towers.forEach(t => {
					let berryField = null;

			        if (t?.pokemon?.item?.id === 'salacBerry') {
			            t.salacBerryTimer = (this.harvest) ? 36000 : 18000;
			            berryField = 'salacBerryTimer';
			        } else if (t?.pokemon?.item?.id === 'liechiBerry') {
			            t.liechiBerryTimer = (this.harvest) ? 36000 : 18000;
			            berryField = 'liechiBerryTimer';
			        } else if (t?.pokemon?.item?.id === 'lansatBerry') {
			            t.lansatBerryTimer = (this.harvest) ? 36000 : 18000;
			            berryField = 'lansatBerryTimer';
			        } else if (t?.pokemon?.item?.id === 'starfBerry') {
			            t.starfBerryTimer = (this.harvest) ? 36000 : 18000;
			            berryField = 'starfBerryTimer';
			        }

					if (berryField && t.isPassenger) {
			            const baseTower = this.towers.find(bt => bt.tile === t.tile && !bt.isPassenger);
			            if (baseTower?.pokemon?.item?.id === 'berryPouch') {
			                baseTower[berryField] = t[berryField];
			            }
			        }
				})
			}

			if (t.ability?.id == 'featherDance') {
				t.feathers = (t.pokemon?.item?.id == 'boiledEgg') ? 30 : 20;
			}

			if (t.ability?.id == 'bulletPunch') {
				t.bulletPunchCharges = 10;
			}

			if (t.ability?.id == 'bulletPunchMega') {
				t.bulletPunchCharges = 5;
			}
		});

		if (this.inChallenge) this.main.game.chrono.start();
		if (this.main.mapScene.isOpen) this.main.mapScene.update();
		if (this.main.editorScene.isOpen) this.main.editorScene.close();
	}

	triggerStall(deadEnemy) {
	    if (!deadEnemy || this.stallTriggeredForDeath.has(deadEnemy)) return;

	    const stall = this.enemies.find(enemy =>
	        enemy !== deadEnemy &&
	        !enemy.dying &&
	        enemy.hp > 0 &&
	        enemy.passive?.id === 'stall' &&
	        !enemy.passiveActivated
	    );

	    if (!stall) return;

	    this.stallTriggeredForDeath.add(deadEnemy);

	    stall.position.x = deadEnemy.position.x;
	    stall.position.y = deadEnemy.position.y;

	    stall.center.x = deadEnemy.center.x;
	    stall.center.y = deadEnemy.center.y;

	    stall.waypoints = deadEnemy.waypoints.slice();
	    stall.waypointIndex = deadEnemy.waypointIndex;

	    stall.hasEnteredCanvas = deadEnemy.hasEnteredCanvas;
	    stall.distanceTraveled = deadEnemy.distanceTraveled;

	    stall.frames.direction = deadEnemy.frames.direction;

	    stall.passiveActivated = true;

	    stall.hasEnteredCanvas =
	        stall.hasEnteredCanvas || deadEnemy.hasEnteredCanvas;

	    if (!this.main.mute[1]) {
	        playSound('teleport', 'effect');
	    }
    }

    swapEnemyPositions(hitEnemy, targetMode = 'random') {
        const canvas = this.main.game.canvas;
        if (!hitEnemy || hitEnemy.hp <= 0 || hitEnemy.dying || !canvas) return false;

        const isOnScreen = enemy =>
            enemy.position.x + enemy.width > 0 &&
            enemy.position.x < canvas.width &&
            enemy.position.y + enemy.height > 0 &&
            enemy.position.y < canvas.height;

        const candidates = this.enemies.filter(enemy =>
            enemy !== hitEnemy &&
            enemy.hp > 0 &&
            !enemy.dying &&
            isOnScreen(enemy)
        );
        if (candidates.length === 0) return false;

        const otherEnemy = targetMode === 'highestDurability'
            ? candidates.reduce((strongest, enemy) =>
                enemy.hp + (enemy.armor ?? 0) > strongest.hp + (strongest.armor ?? 0) ? enemy : strongest
            )
            : candidates[Math.floor(Math.random() * candidates.length)];
        const hitState = {
            center: { ...hitEnemy.center },
            waypoints: hitEnemy.waypoints.slice(),
            waypointIndex: hitEnemy.waypointIndex,
            hasEnteredCanvas: hitEnemy.hasEnteredCanvas,
            distanceTraveled: hitEnemy.distanceTraveled,
            direction: hitEnemy.frames.direction
        };
        const otherState = {
            center: { ...otherEnemy.center },
            waypoints: otherEnemy.waypoints.slice(),
            waypointIndex: otherEnemy.waypointIndex,
            hasEnteredCanvas: otherEnemy.hasEnteredCanvas,
            distanceTraveled: otherEnemy.distanceTraveled,
            direction: otherEnemy.frames.direction
        };

        const applyMovementState = (enemy, state, targetCenter) => {
            enemy.telepathySwap = {
                from: { ...enemy.center },
                to: { ...targetCenter },
                elapsed: 0,
                duration: Math.max(
                    280,
                    Math.min(600, Math.hypot(targetCenter.x - enemy.center.x, targetCenter.y - enemy.center.y) / 1.1)
                )
            };
            enemy.waypoints = state.waypoints;
            enemy.waypointIndex = state.waypointIndex;
            enemy.hasEnteredCanvas = state.hasEnteredCanvas;
            enemy.distanceTraveled = state.distanceTraveled;
            enemy.frames.direction = state.direction;
        };

        applyMovementState(hitEnemy, otherState, otherState.center);
        applyMovementState(otherEnemy, hitState, hitState.center);

        if (!this.main.mute[1]) playSound('teleport', 'effect');
        return targetMode === 'highestDurability' ? otherEnemy : true;
	}

	endWave() {
		this.heavyMetal = false;
		this.anchorShot = false;
		const hadEnemyWeather = Boolean(this.enemyWeather);
		this.enemyWeather = false;
		this.imposedWeather = Boolean(this.map?.weather);
		if (!this.map?.weather || hadEnemyWeather || this.towers.some(tower => tower.ability?.id === 'pixilate')) {
			this.checkWeather();
		}

		if (this.main.player.health[this.routeNumber] <= 0) return;

		if (this.waveStartTime !== null) {
		    this.waveElapsedTime = (performance.now() - this.waveStartTime) / 1000;
		    this.waveStartTime = null;
		}

		this.main.player.stats.wavesCompleted++;
		let bonusGold = Math.floor((5 * (this.routeNumber + 1) * this.waveNumber + Math.pow(this.waveNumber, 1.4))/2);
		if (this.main.player.stars > 150) bonusGold = Math.floor(bonusGold * (this.main.player.stars / 150));

		// MOD: Record handling for endless mode - don't cap at 100
		if (this.main.player.records[this.routeNumber] < this.waveNumber) {
			this.main.player.records[this.routeNumber] = this.waveNumber; // MOD: Removed cap at 100

			if (this.main.player.stars > 50 && !this.map.isSecret) {
				this.main.player.changeGold(bonusGold);
				this.goldWave += bonusGold;
			}
			// MOD: Only award stars for waves 1-100
			if (this.waveNumber <= 100 && !this.map.isSecret) {
				this.main.player.obtainStar();
			}
		}

		this.towers.forEach(t => {
			t.incenseBuff = 0;
			t.incenseTimer = 0;
			t.slowStartTimer = 0;
			t.lightningRodCharge = 0;
			t.bulkUpStop = false;
			t.bulkUpTimer = 0;
			t.bulkUpPower = 0;
			t.meteorMashCount = 0;
			t.laundryStacks = 0;
			t.luckyPunchStack = 0;
			t.luckyPunchTimer = 0;
			t.healUsed = false;
			t.laundryStacks = 0;

			t.pokemon.stadistics['waves'] = (t.pokemon.stadistics['waves'] ?? 0) + 1;
			if (t.ability.id == 'triage' && Math.random() < 0.05) {
				this.main.player.getHealed(1);
			}
			if (t.ability?.id == 'shiftGear') {
				const maxProj = t.projectiles.length;
				t.shiftGearSpeed = 0;
				t.projectiles.forEach((proj, i) => {
	                proj.angularSpeed = 0;
	                proj.angle = (i * Math.PI * 2) / maxProj;
	            })
			}

			if (t.pokemon.specie.key === 'megaSharpedo' && t.pokemon.extra) t.pokemon.recoverTarget = t.pokemon.targetMode;

			if (t.pokemon.recoverItem) {
				this.main.itemController.equip(t.pokemon.recoverItem, t.pokemon);
				if (t.pokemon.item.id === 'quickClaw') {
		      		t.pokemon.changeTargetMode('faster');
		      	} else if (t.pokemon.item.id === 'spindaCocktail') {
		      		t.pokemon.changeTargetMode('random');
		      	}
		      	t.pokemon.recoverItem = null;
			}
		});

		if (this.pendingHeal > 0) {
			playSound('hit3', 'effect');
			this.main.player.getHealed(this.pendingHeal);
		    // this.main.player.achievementProgress.heartRestore += 1;
			this.pendingHeal = 0;
		}

		this.main.player.changeGold(bonusGold);
		this.goldWave += bonusGold;
		if (this.goldWave > this.main.player.stats.maxGoldPerWave[0]) {
			this.main.player.stats.maxGoldPerWave[0] = this.goldWave;
			this.main.player.stats.maxGoldPerWave[1] = this.getRouteTag(this.routeNumber, this.waveNumber);
		}

		let goldPerSecond = this.waveElapsedTime > 0 ? Math.round((this.goldWave / this.waveElapsedTime) * 100) / 100 : 0;
		if (goldPerSecond > this.main.player.stats.maxGoldPerTime[0]) {
			this.main.player.stats.maxGoldPerTime[0] = goldPerSecond;
			this.main.player.stats.maxGoldPerTime[1] = this.getRouteTag(this.routeNumber, this.waveNumber);
		}

		this.goldWave = 0;

		this.waveActive = false;
		// if (this.main.player.health[this.routeNumber] === 1) this.main.player.unlockAchievement(12);

		if (this.isCustom) return this.main.defeatScene.open(true);

		// MOD: Handle endless mode - waves continue past 100
		if ((this.waveNumber < 100 && !this.map.isSecret) || this.endlessMode) {
			if (!this.repeat) this.waveNumber++;
			if (!this.repeat) this.routeWaves[this.routeNumber]++;
			this.main.UI.update();
			this.main.UI.revertUI();

			saveData(this.main.player, this.main.team, this.main.box, this.main.area, this.main.shop, this.main.teamManager);

			const msg = new Element(this.main.scene, {
				className: 'wave-completed',
				text: text.map.waveCompleted[this.main.lang].toUpperCase()
			}).element;

			msg.style.opacity = 0;
			setTimeout(() => {
				msg.style.opacity = 1;
			}, 0);

			setTimeout(() => {
				msg.style.opacity = 0;
				setTimeout(() => msg.remove(), 500);
			}, 1500);

			playSound('end', 'ui');

			// MOD: Preview endless waves without indexing beyond the vanilla table.
			const previewEnemy = this.getWavePreview(this.waveNumber);
			if (previewEnemy) this.main.UI.displayEnemyInfo(previewEnemy, 0);
			const displayWaveNum = this.waveNumber <= 100 ? this.waveNumber : ((this.waveNumber - 1) % 100) + 1;
			const futureWave = this.waves[displayWaveNum]?.preview || [];
			const invisibles = [
				e.ditto, e.kecleon, e.absol, e.lunala, e.froslass, e.mimikyu, e.huntail, e.octillery,
				e.zorua, e.zoroark, e.mimeJr, e.mrMime, e.scraggy, e.scrafty, e.nickit, e.thievul, e.sableye, e.marshadow, e.mew, e.duskull, e.dusclops, e.dusknoir, e.spectrier,
			];

			if (this.autoWave && this.main.autoStop && futureWave.some(poke => invisibles.includes(poke))) {
				this.switchAutoWave();
			}

						if (this.autoWave && this.main.autoStopBoss && this.waveNumber == 50 && this.map.id >= 12) {
				this.switchAutoWave();
			}
			// MOD: Don't auto-stop at wave 100 if in endless mode
			if (this.autoWave && this.main.autoStopBoss && this.waveNumber == 100 && !this.endlessMode) {
				this.switchAutoWave();
			}

			if (this.autoWave) return this.newWave();

			if (this.main.mapScene.isOpen) this.main.mapScene.update();
			if (this.main.shopScene.isOpen) this.main.shopScene.update();
		} else {
			this.towers.forEach(t => { t.pokemon.stadistics['bosses'] = (t.pokemon.stadistics['bosses'] ?? 0) + 1 });
			if (!this.repeat) this.main.finalScene.open();
			else {
				this.main.UI.update();
				this.main.UI.revertUI();
				saveData(this.main.player, this.main.team, this.main.box, this.main.area, this.main.shop, this.main.teamManager);
					const msg = new Element(this.main.scene, {
					className: 'wave-completed',
					text: text.map.waveCompleted[this.main.lang].toUpperCase()
				}).element;

				msg.style.opacity = 0;
				setTimeout(() => {
					msg.style.opacity = 1;
				}, 0);

				setTimeout(() => {
					msg.style.opacity = 0;
					setTimeout(() => msg.remove(), 500);
				}, 1500);

				playSound('end', 'ui');
				this.main.UI.displayEnemyInfo(this.waves[this.waveNumber].preview[0], 0);
				if (this.autoWave) return this.newWave();
			}
		}
	}

	// MOD: Enable endless mode - called from FinalScene continue button
	enableEndlessMode() {
		if (this.inChallenge) return; // Challenges must end at wave 100
		this.endlessMode = true;
		this.waveNumber = 101;
		this.routeWaves[this.routeNumber] = 101;
		this.main.UI.update();
	}

	switchAutoWave() {
		this.autoWave = !this.autoWave;
		if (this.autoWave) {
			this.main.UI.autoWave.style.background = 'var(--autoWave2)';
			if (!this.waveActive) this.newWave();
		} else {
			this.main.UI.autoWave.style.background = 'revert-layer';
		}
	}

	getSpawnPosition(waypointEnemy, travelOffset = 0, lateralOffset = 0) {
		const start = waypointEnemy?.[0] || { x: 0, y: 0 };
		const points = Array.isArray(waypointEnemy) ? waypointEnemy : [];
		const minSegmentLen = 40;

		let unitX = 1;
		let unitY = 0;
		let foundDirection = false;

		for (let i = 0; i < points.length - 1; i++) {
			const a = points[i];
			const b = points[i + 1];
			const segX = (b?.x ?? a?.x ?? start.x) - (a?.x ?? start.x);
			const segY = (b?.y ?? a?.y ?? start.y) - (a?.y ?? start.y);
			const segLen = Math.hypot(segX, segY);

			if (segLen >= minSegmentLen) {
				unitX = segX / segLen;
				unitY = segY / segLen;
				foundDirection = true;
				break;
			}
		}

		if (!foundDirection) {
			const next = points[1] || { x: start.x + 1, y: start.y };
			const dirX = next.x - start.x;
			const dirY = next.y - start.y;
			const dirLen = Math.hypot(dirX, dirY) || 1;
			unitX = dirX / dirLen;
			unitY = dirY / dirLen;
		}

		const perpX = -unitY;
		const perpY = unitX;

		return {
			x: start.x - unitX * travelOffset + perpX * lateralOffset,
			y: start.y - unitY * travelOffset + perpY * lateralOffset,
		};
	}

	normalizeWaveOffset(rawOffset) {
		if (typeof rawOffset === 'number') {
			return {
				x: Number.isFinite(rawOffset) ? rawOffset : 50,
				y: 0,
			};
		}

		return {
			x: Number.isFinite(rawOffset?.x) ? rawOffset.x : 50,
			y: Number.isFinite(rawOffset?.y) ? rawOffset.y : 0,
		};
	}

	spawnEnemies() {
		// ENDLESS MODE: Use endless wave generator for waves > 100
		if (this.endlessMode && this.waveNumber > 100) {
			return this.spawnEndlessWave();
		}

		// ENDLESS MODE: Wave 100 spawns 1 boss using the boss system (not original multi-boss wave)
		if (this.waveNumber === 100) {
			return this.spawnWave100Boss();
		}

		// Original logic for waves 1-99
		let falseWaveNumber = ((this.waveNumber - 1) % 100) + 1;

		const wave = this.waves[falseWaveNumber].wave;
		const defaultOffset = (this.inChallenge.mirror || this.mirrorWM)
			? this.map.offsetMirror
			: this.normalizeWaveOffset(this.waves[falseWaveNumber].offSet ?? this.map.offset);

		wave.forEach((enemy, i) => {
			const waveOffset = ['snivy', 'servine', 'serperior'].includes(enemy?.id)
				? this.normalizeWaveOffset((this.inChallenge.mirror || this.mirrorWM) ? this.map.offset : this.map.offsetMirror) : defaultOffset;
			const xOffset = (i + 1) * waveOffset.x;
			const yOffset = (i + 1) * waveOffset.y;
			const waypointEnemy = this.selectWaypoints(enemy);
			const spawnPos = this.getSpawnPosition(waypointEnemy, xOffset, yOffset);
			if (enemy) {
				this.enemies.push(
					new Enemy(
						spawnPos.x,
						spawnPos.y,
						enemy,
						waypointEnemy,
						this.main,
						this.main.game.ctx,
					)
				)
			}
		})
	}

	// Waves past 1,000 contribute half a step to the growth curves.
	getEffectiveWP(wavesPast100) {
		if (wavesPast100 <= 900) return wavesPast100;
		return 900 + (wavesPast100 - 900) / 2;
	}

    selectWaypoints(enemy, randomize = false) {
		let waypoints;

		if (enemy?.id === 'spinda') {
			waypoints = (this.inChallenge.mirror || this.mirrorWM) ? this.map.spindaWaypointsMirror : this.map.spindaWaypoints;
		} else if (enemy?.id === 'superSpinda') {
			waypoints = (this.inChallenge.mirror || this.mirrorWM) ? this.map.superSpindaWaypointsMirror : this.map.superSpindaWaypoints;
		} else if (['snivy', 'servine', 'serperior'].includes(enemy?.id)) {
			waypoints = (this.inChallenge.mirror || this.mirrorWM) ? this.map.waypoints : this.map.waypointsMirror;
		} else {
			waypoints = (this.inChallenge.mirror || this.mirrorWM) ? this.map.waypointsMirror : this.waypoints;
		}

        if (!randomize) {
            if (this.waveNumber === 100 && this.map.id === 21) return waypoints[0];
            if (this.waveNumber === 100 && this.map.id === 40) return waypoints[1];
            if (this.waveNumber === 100 && this.map.id === 44) return waypoints[1];
        }

		return waypoints[Math.floor(Math.random() * waypoints.length)];
	}

	rebuildPlusMinusLinks(maxSearchRange = 2000) {
	    this.linkBeams = this.linkBeams || [];
	    this.linkBeams = this.linkBeams.filter(lb => lb && lb.type && lb.type !== 'plusminus');

	    const plus = [];
	    const minus = [];

	    for (const t of this.towers) {
	        if (!t || !t.ability) continue;
	        if (t.ability.id === 'plus') plus.push(t);
	        else if (t.ability.id === 'minus') minus.push(t);
	    }

	    for (const p of plus) {
	        for (const m of minus) {
	            if (p === m) continue;

	            const dx = m.center.x - p.center.x;
	            const dy = m.center.y - p.center.y;
	            const d = Math.hypot(dx, dy);
	            if (d > maxSearchRange) continue;

	            const a = p.pokemon?.tilePosition ?? p.tile?.id ?? Math.random();
	            const b = m.pokemon?.tilePosition ?? m.tile?.id ?? Math.random();
	            const pairKey = (a < b) ? `${a}-${b}` : `${b}-${a}`;

	            const exists = this.linkBeams.some(lb => lb && lb.pairKey === pairKey);
	            if (exists) continue;

	            const lb = new LinkBeam(p, m, { width: 10, hitCooldown: 900, maxRange: 2000, color: (p.pokemon?.specie?.color || '#ff6600') });

	            lb.type = 'plusminus';
	            lb.pairKey = pairKey;

	            this.linkBeams.push(lb);
	        }
	    }
	}

	// Build the deterministic part once per wave, before choosing a lane or rolling shinies.
	getEndlessWavePlan(wave) {
		// === GET WAVE PREVIEW ENEMIES ===
		const templateWaveNum = ((wave - 1) % 100) + 1;
		const waveData = this.waves[templateWaveNum] || this.waves[1];
		const wavePreview = waveData?.preview || [];

		// === HP SCALING (exponential early, polynomial tail) ===
		// Balanced so level N Pokemon can roughly reach wave N
		const wavesPast100 = wave - 100;
		const ewp = this.getEffectiveWP(wavesPast100);
		const baseBudget = 160000;
		let hpMult;
		if (ewp <= 1300) {
			hpMult = Math.pow(1.00558, ewp);
		} else {
			const base = Math.pow(1.00558, 1300); // anchor at wave 1800
			const extra = ewp - 1300;
			hpMult = base * Math.pow(extra / 100 + 1, 0.6);
		}
		const powerBudget = Math.floor(baseBudget * hpMult * 0.775); // ~22.5% HP reduction (shifted W5200→W5000)

		// MOD: Speed scaling — gentle logarithmic curve (uses effective wp)
		const speedMult = 1 + 0.3 * Math.log2(1 + ewp / 2500); // slowed: 30% speed scaling
		// MOD: Regeneration scaling — flat percentage of max HP, no DPS-based cap
		// Asymptotically approaches 3.33% of max HP/sec (reduced from 5%)
		const regenScale = 0.0333 * ewp / (ewp + 3000);

		// === ENEMY COUNT (asymptotic, hard cap 600 — deferred spawning handles perf) ===
		const linearCount = Math.floor(20 + wavesPast100 * 1.2);
		const asymptoticCount = Math.floor(200 + 600 * wavesPast100 / (wavesPast100 + 3000));
		const totalEnemyCount = Math.min(linearCount, asymptoticCount, 600);

		// === SEEDED RANDOM FOR CONSISTENT WAVES ===
		const seed = wave * 12345;
		const rng = (n) => {
			const x = Math.sin(seed + n) * 10000;
			return x - Math.floor(x);
		};
		let rngCounter = 0;

		// Split the budget inversely by base HP. Keep the original rounding order.
		const hpValues = wavePreview.map(p => p.hp || 100);
		const inverseHp = hpValues.map(hp => 1 / hp);
		const totalInverse = inverseHp.reduce((a, b) => a + b, 0);
		const enemyCounts = inverseHp.map(inv => Math.max(1, Math.floor(totalEnemyCount * (inv / totalInverse))));

		// Calculate HP scale factor from power budget (matches UI exactly)
		let totalBaseHp = 0;
		wavePreview.forEach((p, idx) => {
			totalBaseHp += (p.hp || 100) * enemyCounts[idx];
		});
		const hpScaleFactor = totalBaseHp ? powerBudget / totalBaseHp : 1;

		const minHpPerEnemy = Math.floor(powerBudget / totalEnemyCount);
		const tankiest = wavePreview.reduce((a, b) =>
			(a.hp || 0) + (a.armor || 0) > (b.hp || 0) + (b.armor || 0) ? a : b, wavePreview[0]);

		const order = [];
		const groups = wavePreview.map((template, index) => {
			const count = enemyCounts[index];
			const elite = template === tankiest ? Math.floor(count * 0.2) : 0;
			const champion = template === tankiest ? Math.floor(count * 0.1) : 0;
			const baseHp = Math.floor(Math.max(template.hp, template.hp * hpScaleFactor, minHpPerEnemy));
			const baseArmor = Math.floor((template.armor || 0) * (1 + 0.03 * ewp)) || Math.floor(baseHp * 0.05);
			const variants = [];
			const addVariant = (kind, amount, hp, armor) => {
				if (!amount) return;
				const enemy = {
					...template, hp, armor,
					speed: template.speed * speedMult,
					regeneration: Math.max(template.regeneration || 0, Math.floor(hp * regenScale)),
					gold: Math.floor(template.gold * (1 + wavesPast100 * 0.11))
				};
				const variant = { kind, count: amount, enemy, invisibleCount: 0 };
				variants.push(variant);
				for (let i = 0; i < amount; i++) order.push({ variant });
			};
			addVariant('ordinary', count - elite - champion, baseHp, baseArmor);
			addVariant('elite', elite, baseHp * 2, Math.floor(baseArmor * 1.5));
			addVariant('champion', champion, baseHp * 3, baseArmor * 2);
			return { template, count, variants };
		});

		// The visibility cap applies to individuals in seeded spawn order, not species.
		for (let i = order.length - 1; i > 0; i--) {
			const j = Math.floor(rng(rngCounter++) * (i + 1));
			[order[i], order[j]] = [order[j], order[i]];
		}
		let remaining = Math.floor(1000 * wavesPast100 / (wavesPast100 + 6000));
		for (const entry of order) {
			entry.invisible = !!entry.variant.enemy.invisible && remaining > 0;
			if (entry.invisible) {
				entry.variant.invisibleCount++;
				remaining--;
			}
		}
		const slowest = wavePreview.reduce((min, p) => Math.min(min, p.speed || 1), Infinity);
		return { groups, order, lane: rng(rngCounter), baseSpeed: slowest * speedMult };
	}

	spawnEndlessWave() {
		const wave = this.waveNumber;
		if (wave % 100 === 0) return this.spawnEndlessBossWave();
		const { order, lane, baseSpeed } = this.getEndlessWavePlan(wave);
		const wavesPast100 = wave - 100;

		// === SPACING ===
		// MOD: Stack multiple enemies at the same spawn point so they arrive as packs.
		// "stackSize" = how many enemies share one spawn slot (increases with wave).
		// "slotGap" = pixels between each spawn slot (stays readable).
		// MOD: Stream-style spawning — enemies spread out for visual density
		// Small stacks (max 3) with wider gaps create a steady stream, not a clump
		// Wave 101: 1 per slot, 25px gap (vanilla feel)
		// Wave 600: 2 per slot, 20px gap (pairs)
		// Wave 1000+: 3 per slot, 15px gap (dense stream)
		const stackSize = Math.min(3, 1 + Math.floor(wavesPast100 / 500));
		const slotGap = Math.max(15, 25 - Math.floor(wavesPast100 / 200));

		const waypointEnemy = this.waypoints[Math.floor(lane * this.waypoints.length)];
		const spawnDescriptors = [];
		order.forEach(({ variant, invisible }, i) => {
			const scaledEnemy = { ...variant.enemy, invisible };

			// Enemies within the same stack share the same spawn slot (same x position)
			const slotIndex = Math.floor(i / stackSize);
			const xOffset = slotIndex * slotGap;
			// Small y jitter within a stack so stacked enemies don't perfectly overlap
			const stackPos = i % stackSize;
			const yJitter = (stackPos - Math.floor(stackSize / 2)) * 2;

			const travelOffset = xOffset + 50;
			const spawnPos = this.getSpawnPosition(waypointEnemy, travelOffset, yJitter);
			spawnDescriptors.push({
				x: spawnPos.x,
				y: spawnPos.y,
				enemy: scaledEnemy,
				waypoints: waypointEnemy,
				xOffset: xOffset,  // distance from screen edge — used for deferred timing
			});
		});

		// Sort by xOffset ascending so closest-to-screen enemies spawn first
		spawnDescriptors.sort((a, b) => a.xOffset - b.xOffset);

		// Spawn the first batch immediately (enemies already near/on screen)
		// and queue the rest for deferred spawning
		const SPAWN_BUFFER = 100; // spawn enemies when they'd be within 100px of screen edge
		for (const desc of spawnDescriptors) {
			if (desc.xOffset <= SPAWN_BUFFER) {
				this.enemies.push(
					new Enemy(desc.x, desc.y, desc.enemy, desc.waypoints, this.main, this.main.game.ctx)
				);
			} else {
				this._spawnQueue.push(desc);
			}
		}
		this._spawnElapsed = 0;
		// Store SLOWEST enemy speed for spawn timing — ensures no enemy spawns late
		// Enemy speed is in px per (1000/60)ms frame, so the slowest base speed governs timing
		this._spawnBaseSpeed = baseSpeed;
	}

	// MOD: Deferred spawn queue tick — called each frame from Game.animate()
	// Spawns queued enemies as time progresses, based on how far they'd have traveled
	tickSpawnQueue(deltaMs) {
		if (this._spawnQueue.length === 0) return;
		this._spawnElapsed += deltaMs;

		// Calculate how many pixels the wave front has traveled since wave start
		// Enemy speed is in px per (1000/60)ms frame units, so px/ms = speed * 60/1000
		// Average base speed for spawn timing — use a conservative estimate
		// so enemies spawn slightly before they'd actually reach screen edge
		const pxPerMs = (this._spawnBaseSpeed || 1) * 60 / 1000;
		const distanceTraveled = this._spawnElapsed * pxPerMs;
		const SPAWN_BUFFER = 100;

		// Spawn all enemies whose xOffset has been reached by the wave front
		while (this._spawnQueue.length > 0) {
			const next = this._spawnQueue[0];
			// Enemy needs to travel (xOffset - SPAWN_BUFFER) px to be near screen
			if (distanceTraveled >= next.xOffset - SPAWN_BUFFER) {
				this._spawnQueue.shift();
				this.enemies.push(
					new Enemy(next.x, next.y, next.enemy, next.waypoints, this.main, this.main.game.ctx)
				);
			} else {
				break; // Queue is sorted, so no later enemies are ready either
			}
		}
	}

	// ENDLESS MODE: Get enemy pool categorized by power tier
	getEndlessEnemyPool(wave) {
		const swarm = [
			e.rattata, e.caterpie, e.ledyba, e.poliwag, e.diglett, e.sandshrew,
			e.rookidee, e.doduo, e.bellsprout, e.chingling, e.minccino, e.sneasel,
			e.swinub, e.hoothoot, e.swablu, e.silicobra, e.larvitar, e.sandile,
			e.axew, e.snover, e.poochyena, e.bonsly, e.golett, e.venonat
		].filter(Boolean);

		const elite = [
			e.raticate, e.butterfree, e.ledian, e.corvisquire, e.corviknight,
			e.dodrio, e.weepinbell, e.victreebel, e.chimecho, e.sudowoodo,
			e.chansey, e.volbeat, e.illumise, e.phantum, e.trevenant,
			e.tyranitar, e.sandaconda, e.pupitar, e.krokorok, e.krookodile,
			e.hippowdon, e.golurk, e.darmanitan, e.maractus, e.lunatone, e.solrock,
			e.cacturne, e.poliwrath, e.gligar, e.claydol, e.sigilyph, e.gliscor,
			e.flygon, e.haxorus, e.mightyena, e.furfrou, e.miltank,
			e.cinccino, e.weavile, e.piloswine, e.mamoswine, e.noctowl, e.altaria,
			e.abomasnow, e.drampa, e.togedemaru, e.kangaskhan, e.minior,
			e.arcanineHisui, e.growlitheHisui, e.fraxure
		].filter(Boolean);

		if (wave > 200) {
			const superElite = [e.volbeat, e.illumise, e.flygon, e.haxorus, e.miltank, e.furfrou].filter(Boolean);
			elite.push(...superElite);
		}

		return { swarm, elite };
	}

	// MOD: Deterministic escort type selection for boss waves (same result for spawn + preview)
	getEscortTypes(wave, count) {
		const pool = this.getEndlessEnemyPool(wave);
		const escorts = pool.elite;
		if (escorts.length === 0) return [];

		// Seeded selection: pick evenly spaced from the sorted pool based on wave number
		const step = Math.max(1, Math.floor(escorts.length / count));
		const offset = wave % step;
		const selected = [];
		const seen = new Set();
		for (let i = 0; i < escorts.length && selected.length < count; i++) {
			const idx = (offset + i * step) % escorts.length;
			const esc = escorts[idx];
			if (!seen.has(esc.id)) {
				seen.add(esc.id);
				selected.push(esc);
			}
		}
		return selected;
	}

	// A detailed preview contains one group per icon and one stat line per rank.
	// Keep the single-template lookup cheap for scene transitions.
	getWavePreview(waveNum, { detailed = false } = {}) {
		if (waveNum < 100) return this.waves[waveNum]?.preview?.[0];
		if (waveNum % 100 !== 0) {
			if (detailed) return this.getEndlessWavePlan(waveNum).groups;
			return (this.waves[((waveNum - 1) % 100) + 1] || this.waves[1])?.preview?.[0];
		}

		let boss = e[BOSS_KEYS[this.routeNumber] || 'shaymin'];
		if (waveNum === 100) {
			// Enemy applies both the five-wave bonus and the doubling after the shiny roll.
			boss ??= Object.values(BOSS_KEYS).map(key => e[key]).find(Boolean);
			if (!boss && !this.waves[100]?.wave) boss = e.rattata || Object.values(e)[0];
			if (!detailed) return boss;
			if (!boss) return []; // use the vanilla wave table as a last resort
			return [{ template: boss, count: 1, variants: [{ kind: 'boss', count: 1, enemy: boss }] }];
		}
		if (!detailed) return boss;
		if (!boss) return [];

		const wavesPast100 = waveNum - 100;
		const ewp = this.getEffectiveWP(wavesPast100);
		const bossCount = Math.floor(waveNum / 100);
		const escortCount = Math.min(100, Math.floor((waveNum - 200) / 50) * 5);
		// Preserve the five-wave multiplier and the growth transition at wave 2,200.
		let hpMult = 1 + 0.02 * Math.floor((waveNum - 1) / 5);
		hpMult *= ewp <= 1500 ? Math.pow(2, ewp / 335)
			: Math.pow(2, 1500 / 335) * Math.pow((ewp - 1500) / 200 + 1, 0.85);
		const regenScale = 0.0167 * ewp / (ewp + 3000);
		const group = (template, kind, count, weight, countFactor) => {
			const hp = Math.floor(template.hp * hpMult * weight * countFactor * 0.775);
			const enemy = {
				...template, hp,
				armor: Math.floor((template.armor || 0) * (1 + 0.03 * ewp)),
				speed: template.speed * (1 + 0.3 * Math.log2(1 + ewp / 2500)),
				regeneration: Math.max(template.regeneration || 0, Math.floor(hp * regenScale)),
				gold: Math.floor(template.gold * (1 + wavesPast100 * 0.11))
			};
			return { template, count, variants: [{ kind, count, enemy }] };
		};
		const groups = [group(boss, 'boss', bossCount, 2, 1 / Math.pow(bossCount, 2 / 3))];
		if (escortCount > 0) {
			const escorts = this.getEscortTypes(waveNum, 3);
			escorts.forEach((template, index) => {
				const count = Math.ceil((escortCount - index) / escorts.length);
				groups.push(group(template, 'escort', count, 0.75, 1 / Math.pow(escortCount, 0.35)));
			});
		}
		return groups;
	}

	spawnEndlessBossWave() {
		const wave = this.waveNumber;
		const [boss, ...escorts] = this.getWavePreview(wave, { detailed: true });
		if (!boss) return;
		const bossCount = boss.count;
		const scaledBoss = boss.variants[0].enemy;
		const waypointEnemy = this.waypoints[Math.floor(Math.random() * this.waypoints.length)];
		const bossSpacing = Math.max(80, 150 - Math.floor(wave / 10));

		for (let i = 0; i < bossCount; i++) {
			const xOffset = (i + 1) * bossSpacing;
			const spawnPos = this.getSpawnPosition(waypointEnemy, xOffset);
			this.enemies.push(
				new Enemy(
					spawnPos.x,
					spawnPos.y,
					scaledBoss,
					waypointEnemy,
					this.main,
					this.main.game.ctx,
				)
			);
		}

		const escortCount = escorts.reduce((sum, group) => sum + group.count, 0);
		for (let i = 0; i < escortCount; i++) {
			const escort = escorts[i % escorts.length].variants[0].enemy;
			const xOffset = (bossCount + 1) * bossSpacing + (i + 1) * 25;
			const spawnPos = this.getSpawnPosition(waypointEnemy, xOffset);
			this.enemies.push(new Enemy(spawnPos.x, spawnPos.y, { ...escort }, waypointEnemy, this.main, this.main.game.ctx));
		}
	}

	spawnWave100Boss() {
		const boss = this.getWavePreview(100);
		if (!boss) {
			const vanillaWave = this.waves[100];
			if (vanillaWave && vanillaWave.wave) {
				const wave = vanillaWave.wave;
				const waveOffset = this.normalizeWaveOffset(vanillaWave.offSet);
				wave.forEach((enemy, i) => {
					if (!enemy) return;
					const xOffset = (i + 1) * waveOffset.x;
					const yOffset = (i + 1) * waveOffset.y;
					const waypointEnemy = this.waypoints[Math.floor(Math.random() * this.waypoints.length)];
					const spawnPos = this.getSpawnPosition(waypointEnemy, xOffset, yOffset);
					this.enemies.push(
						new Enemy(
							spawnPos.x,
							spawnPos.y,
							enemy,
							waypointEnemy,
							this.main,
							this.main.game.ctx,
						)
					);
				});
				return;
			}
			this.waveActive = false;
			return;
		}

		const waypointEnemy = this.waypoints[Math.floor(Math.random() * this.waypoints.length)];
		const spawnPos = this.getSpawnPosition(waypointEnemy, 150);
		this.enemies.push(
			new Enemy(
				spawnPos.x,
				spawnPos.y,
				boss,
				waypointEnemy,
				this.main,
				this.main.game.ctx,
			)
		);
	}

	recalculateAuras() {
        const lunarBlessingTargets = new Set(
            this.towers.filter(tower => tower.lunarBlessingAura)
        );
        this.towers.forEach(auraTower => {
            if (auraTower.ability?.id !== 'lunarBlessing') return;
            this.towers.forEach(tower => {
                if (tower === auraTower) return;
                const distance = Math.hypot(
                    tower.center.x - auraTower.center.x,
                    tower.center.y - auraTower.center.y
                );
                if (distance <= auraTower.range) lunarBlessingTargets.add(tower);
            });
        });


	    this.towers.forEach(t => {
	        t.power = t.basePower;
	        t.projectile.power = t.basePower;
	        t.auraBuffActive = false;
	    });

	    this.towers.forEach(auraTower => {
	        if (!auraTower.ability || auraTower.ability.id !== 'powerAura') return;
	        const auraRange = auraTower.range;

	        this.towers.forEach(tower => {
	            if (tower === auraTower) return;
	            const dx = tower.center.x - auraTower.center.x;
	            const dy = tower.center.y - auraTower.center.y;
	            const distance = Math.hypot(dx, dy);

	            if (distance <= auraRange) {
	                tower.auraBuffActive = true;
	                tower.power = Math.ceil(tower.basePower * 1.2);
	                tower.projectile.power = tower.power;
	            }
	        });
	    });

        lunarBlessingTargets.forEach(tower => tower.recalculatePower());

	    if (this.map.id == 20 && !this.main.player.secrets.phione && this.towers.length == 2) {
		if (
			[104, 70].includes(this.towers[0].pokemon.id) &&
			[104, 70].includes(this.towers[1].pokemon.id)
		) {
			this.main.player.secrets.phione = true;
			this.main.UI.getSecret('phione');
		}
	    }
	}

	getRouteTag(route, wave) {
        const data = routeData[route];
        if (!data || data.isSecret) return '???';
        return `${data.name[0].replace('Route ', 'R')} W${wave}`;
	}

	changeWave(i) {
		if (this.waveActive) return playSound('pop0', 'ui');
		playSound('option', 'ui');

		let nextWave = this.waveNumber + i;
		// MOD: Allow wave selection up to player's record (supports endless mode past 100)
		const maxWave = Math.max(this.main.player.records[this.routeNumber] || 0, 100);
		if (nextWave <= 0) nextWave = maxWave;
		else if (nextWave > maxWave) nextWave = 1;

		// MOD: Enable endless mode if we've navigated past 100
		if (nextWave > 100) this.endlessMode = true;

		this.waveStartTime = null;
		this.goldWave = 0;

		this.towers.forEach(t => {
			t.incenseBuff = 0;
			t.incenseTimer = 0;
			t.slowStartTimer = 0;
			t.lightningRodCharge = 0;
			t.shiftGearSpeed = 0;
			t.bulkUpStop = false;
			t.bulkUpTimer = 0;
			t.bulkUpPower = 0;
			t.meteorMashCount = 0;
			t.laundryStacks = 0;
			t.luckyPunchStack = 0;
			t.luckyPunchTimer = 0;
			t.healUsed = false;
			t.laundryStacks = 0;
		});

		this.waveNumber = nextWave;
		this.routeWaves[this.routeNumber] = nextWave;
		this.main.UI.update();
		this.main.UI.revertUI();
		this.waveActive = false;
		this.enemies = [];

		// MOD: Display enemy info with cycled wave number
		const previewEnemy = this.getWavePreview(this.waveNumber);
		if (previewEnemy) this.main.UI.displayEnemyInfo(previewEnemy, 0);

		this.hitsReceived = 0;
		this.defeatedEnemiesWave = 0;
		this.defeatedEnemiesWaveByUB = 0;
		this.totalDamageDealt = 0;
		this.totalTrueDamageDealt = 0;
		this.shellBellWaveUsed = false;
		this.sturdyUsed = false;
		this.iceBodyActivated = false;
		this.clefairyDollUsed = false;
		this.leftoversWaveUsed = false;
		this.heartScale = 0;
		this.roomService = 0;
        this.playerHealed = false;
		this.healUsed = {};
		this.moxieUsers = {};
		this.speedBoostUsers = {};
		this.focusEnergyUsers = {};
		this.bulkUpUsers = {};
		this.meteorMashUsers = {};

		this.main.UI.update();
	}

	useBell() {
		if (this.waveNumber === 100) {
			playSound('bronzor1', 'effect');
			if (this.waveActive) {
				this.enemies.forEach(enemy => {
				if (!enemy.dying) {
					enemy.passiveCharges = 0;
					enemy.baseSpeed += 0.3;
					enemy.speed += 0.3;
				}
			});
			}
		} else if (!this.usedBell) {
			if (
				(this.inChallenge?.lvlCap || this.inChallenge?.toughEnemies || this.inChallenge?.slotLimit || this.inChallenge?.noItems) &&
				!this.extraBell
			) {
				this.extraBell = true;
			} else {
				this.usedBell = true;
				this.main.UI.secretBronzor.style.pointerEvents = 'none';
			}

			playSound('bell', 'effect');

			let stunDuration = (this.inChallenge) ? 2 : 1;
			stunDuration += this.waveNumber * 0.04;

			if (this.waveActive) {
				this.enemies.forEach(enemy => {
				if (!enemy.dying) enemy.applyStatusEffect({ type: 'stun', duration: stunDuration });
			});
			}
		}
	}

	updateChessPieces() {
		setTimeout(() => {
			this.chessPieces.forEach(piece => piece.setActive(false));

			const rules = {
				kingdra: {
					17: ['h1', 'h2'],
					23: ['h1'],
					14: ['h1'],
					26: ['h1'],
					16: ['h2']
				},

				vespiquen: {
					10: ['q1'],
					13: ['q1']
				},

				pawniard: {
					19: ['p4'],
					23: ['p6'],
					25: ['p6', 'p7']
				},

				bisharp: {
					0: ['b1'],
					8: ['b1'],
					18: ['b1'],
					21: ['b1'],
					9: ['b2'],
					14: ['b2'],
					26: ['b1', 'b2'],
					30: ['b1'],
					2: ['b1', 'b2']
				},

				kingambit: {
					24: ['k1'],
					25: ['k1'],
				},

				stakataka: {
					8: ['t1'],
					9: ['t1'],
					5: ['t2'],
					14: ['t2'],
					19: ['t2'],
					21: ['t2'],
					23: ['t2'],
					24: ['t2'],
					25: ['t2'],
					26: ['t2'],
					10: ['t1', 't2']
				}
			};

			const allowedPieces = new Set();

			this.towers.forEach(tower => {
				const specie = (tower.pokemon?.specie?.key == 'ditto') ? tower.pokemon?.adn?.key :  tower.pokemon?.specie?.key;
				const tileId = tower.tile?.id;

				if (!specie || tileId == null || !rules[specie]) return;

				const pieces = rules[specie][tileId];
				if (!pieces) return;

				pieces.forEach(piece => allowedPieces.add(piece));
			});

			this.activePieces = 0;

			this.chessPieces.forEach(piece => {
				if (allowedPieces.has(piece.chessType)) {
					piece.setActive(true);
					this.activePieces++;
				}
			});

		}, 50);
	}

	updateLinkBeams(delta) {
	    if (!this.linkBeams || this.linkBeams.length === 0) return;

	    for (let i = this.linkBeams.length - 1; i >= 0; i--) {
	        const lb = this.linkBeams[i];
	        if (!lb) { this.linkBeams.splice(i, 1); continue; }

	        if (!this.towers.includes(lb.fromTower) || !this.towers.includes(lb.toTower)) {
	            this.linkBeams.splice(i, 1);
	            continue;
	        }

	        const fp = lb.fromTower?.pokemon?.tilePosition;
	        const tp = lb.toTower?.pokemon?.tilePosition;
	        if (fp === undefined || tp === undefined || fp === -1 || tp === -1) {
	            this.linkBeams.splice(i, 1);
	            continue;
	        }

	        if (typeof lb.update === 'function') lb.update(delta);
	        if (typeof lb.draw === 'function') lb.draw();

	        if (!lb.active) {
	            this.linkBeams.splice(i, 1);
	        }
	    }
	}

	createSpikeZone(position, tower, options = {}) {
	    this.spikeZones = this.spikeZones || [];

	    const radius = options.radius ?? 40;
	    const dedupDistance = options.dedupDistance ?? Math.max(24, radius * 0.5);
	    const dedupTime = options.dedupTime ?? 250;

	    const now = Date.now();

	    for (const sz of this.spikeZones) {
	        if (!sz) continue;

	        if (!sz.active) continue;

	        const life = now - sz.createdAt;
	        const remaining = sz.duration - life;
	        if (remaining <= sz.duration * 0.1) continue;

	        const sameTower = (sz.tower === tower);

	        const dx = sz.x - position.x;
	        const dy = sz.y - position.y;
	        const dist = Math.hypot(dx, dy);

	        if (dist <= dedupDistance && (sameTower || life <= dedupTime)) {
	            return sz;
	        }
	    }

	    const spike = new SpikeZone(position, tower, options);
	    this.spikeZones.push(spike);
	    return spike;
	}

	updateSpikeZones(delta) {
	    if (!this.spikeZones || this.spikeZones.length === 0) return;

	    const ctx = this.main && this.main.game ? this.main.game.ctx : (this.spikeZones[0] && this.spikeZones[0].ctx);

	    for (let i = this.spikeZones.length - 1; i >= 0; i--) {
	        const sz = this.spikeZones[i];
	        if (!sz) { this.spikeZones.splice(i, 1); continue; }

	        if (typeof sz.update === 'function') sz.update(delta);
	        if (typeof sz.draw === 'function') {
	            if (!sz.ctx && ctx) sz.ctx = ctx;
	            sz.draw();
	        }

	        if (!sz.active) {
	            this.spikeZones.splice(i, 1);
	        }
	    }
	}
}
