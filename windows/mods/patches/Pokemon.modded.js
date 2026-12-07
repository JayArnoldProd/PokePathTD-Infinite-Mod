import { pokemonData, pokemonDataById } from '../data/pokemonData.js';
import { projectileData } from '../data/projectileData.js';
import { playSound } from '../../file/audio.js';

export class Pokemon {
	constructor(
		specie, lvl, targetMode, main, adn = undefined, favorite = false, item = null, alias = undefined, isShiny = false,
		hideShiny = false, isMega = false, isReset = false, skin = null, extra = false, acquisitionDate = Date.now(), stadistics = {}, hasCustomSkin = false, unownForm = undefined
	) {
		this.main = main;

		this.specie = specie;
		this.lvl = lvl;
		this.cost;

		this.id = this.specie.id;
		this.adn = adn;
		this.tilePosition = -1;
		this.favorite = favorite;
		this.isShiny = isShiny;
		this.isMega = isMega;
		this.isReset = isReset;
		this.acquisitionDate = acquisitionDate;
		this.stadistics = stadistics;
		this.hasCustomSkin = hasCustomSkin;

		this.skin = skin;
		this.extra = extra;
		this.sprite = JSON.parse(JSON.stringify((this.skin == null || this.isMega) ? specie.sprite : this.skin));
		this.name = specie.name;
		this.alias = alias;
		this.unownForm = unownForm;
		this.ability = specie.ability;
		this.tiles = specie.tiles;
		this.projectile = specie.projectile;
		if (this.hasCustomSkin) this.setCustomSkin();
		this.rangeType = specie.rangeType;
		this.attackType = specie.attackType;

		// MOD: ENDLESS MODE - Asymptotic/endless scaling for all stats
		// AOE Pokemon get slower speed decay (4x) and slower range growth (2x)
		const isAOE = this.attackType === 'area';
		const isOrbital = this.attackType === 'orbital';
		this.speed = this.calculateAsymptoticSpeed(this.specie.speed.base, this.specie.speed.scale, lvl, isAOE);
		this.orbitalSpeed = isOrbital ? this.calculateOrbitalAngularSpeed(lvl) : 0;
		this.power = Math.floor(this.specie.power.base + (this.specie.power.scale * lvl));
		this.range = isOrbital
			? this.calculateOrbitalRange(this.specie.range.base, this.specie.range.scale, lvl)
			: this.calculateEndlessRange(this.specie.range.base, this.specie.range.scale, lvl, isAOE);

		if (item) {
			const indx = this.main.player.items.findIndex(i => i.id === item.id);
			if (indx !== -1) {
				this.item = this.main.player.items[indx];
				if (this.ability.id != 'magician') this.item.equipedBy = this.id;
			}
		}

		//HABILIDADES
		this.ricochet = this.specie.ricochet ?? 0;
		this.orbital = this.calculateOrbitalCount(this.specie.orbital ?? 0, lvl);
		this.streamAngle = this.specie.streamAngle ?? 0;
		this.bombardmentArea = this.specie.bombardmentArea ?? 0;
		this.bombardmentSplash = this.specie.bombardmentSplash ?? 0;

		this.innerRange = this.specie.range.inner;
		this.critical = this.calculateEndlessCrit(this.specie.critical.base, this.specie.critical.scale, lvl);
		this.setCost();

		this.isDeployed = false;
		this.inGroup = false;

		this.healUsed = false;
		this.damageDealt = 0;
		this.trueDamageDealt = 0;

		if (targetMode == undefined) {
            if (this.attackType == 'area' || this.ability.id == 'dischargeRelay' || this.ability.id == 'dischargeRelayMega') this.targetMode = 'area';
			if (this.attackType == 'bombardment') this.targetMode = 'bombardment';
			// else if (
			// 	this.ability.id == 'quadraShot' || this.ability.id == 'tripleShot' || this.ability.id == 'doubleShot' ||
			// 	this.ability.id == 'curseDoubleShot' || this.ability.id == 'cradily' || this.ability.id == 'poisonDoubleShot' ||
			// 	this.ability.id == 'armorBreakDoubleShot' || this.ability.id == 'octaShot'
			// ) this.targetMode = 'available';
			else if (this.attackType == 'aura') this.targetMode = 'aura';
			else if (this.ability.id == 'scrappy' || this.ability.id == 'frisk' || this.ability.id == 'vigilantFrisk' || this.ability.id == 'moongeistBeam' || this.ability.id == 'grimNeigh') this.targetMode = 'invisible';
			else if (this.ability.id == 'burn') this.targetMode = 'notBurned';
			else if (this.ability.id == 'spinda') this.targetMode = 'random';
			else if (this.ability.id == 'curse' || this.ability.id == 'curseDoubleShot') this.targetMode = 'curseable';
			else if (this.ability.id == 'willOWisp') this.targetMode = 'cursed';
			else this.targetMode = 'first';
		} else this.targetMode = targetMode;
		//if (this.ability.id == 'poisonDoubleShot') this.targetMode = 'available';
        if (this.attackType == 'area' || this.ability.id == 'dischargeRelay' || this.ability.id == 'dischargeRelayMega') this.targetMode = 'area';
		if (this.attackType == 'aura') this.targetMode = 'aura';
		if (this.attackType == 'bombardment') this.targetMode = 'bombardment';

		if (
			this.item?.id == 'inverter' &&
			this.specie.key == 'malamar'
		) {
			this.innerRange = 150;
			this.range = 300;
			this.rangeType = 'donut';
		}

		this.form = (this.specie.form) ? this.specie.key : false;
		this.baseSprite = JSON.parse(JSON.stringify(this.sprite));
		this.hideShiny = hideShiny;

		if (this.specie?.key === 'unown') this.updateUnownSprite();

		if (this.isShiny) {
			if (!this.hideShiny) this.setShiny();
			this.main.player.shinyAmount++;
		}
		this.updateItemFormSprite();
	}

	// MOD: Asymptotic speed scaling - speed approaches minimum but never reaches 0
	calculateAsymptoticSpeed(baseSpeed, scale, level, isAOE = false) {
		// For levels 1-100, use vanilla formula
		if (level <= 100) {
			return Math.floor(baseSpeed + (scale * level));
		}

		// For levels > 100, use asymptotic curve
		// Speed at level 100 as baseline
		const speed100 = baseSpeed + (scale * 100);

		// Minimum speed floor (5% of speed at level 100, minimum 50ms)
		const minSpeed = Math.max(50, Math.floor(speed100 * 0.05));

		// Calculate asymptotic approach: speed decreases but never goes below minSpeed
		// AOE Pokemon decay 4x slower to balance their multi-target advantage
		const excessLevels = level - 100;
		const decayRate = isAOE ? 0.00125 : 0.005;
		const decayFactor = Math.exp(-decayRate * excessLevels);

		// Interpolate between speed100 and minSpeed
		const asymptoticSpeed = minSpeed + (speed100 - minSpeed) * decayFactor;

		return Math.max(minSpeed, Math.floor(asymptoticSpeed));
	}

	// MOD: Endless crit scaling - asymptotic approach to 100%
	// Every 100 levels past 100, close 50% of the remaining gap to 100%
	calculateEndlessCrit(base, scale, level) {
		if (level <= 100) {
			return base + (scale * level);
		}
		const critAt100 = base + (scale * 100);
		const periods = (level - 100) / 100;
		const remainingGap = (100 - critAt100) * Math.pow(0.5, periods);
		return 100 - remainingGap;
	}

	// MOD: Endless range scaling - logarithmic growth past level 100
	// Freezes linear component at level 100, then applies log multiplier
	// 1x at level 100, 3x at level 1000
	calculateEndlessRange(base, scale, level, isAOE = false) {
		if (level <= 100) {
			return Math.floor(base + (scale * level));
		}
		// Freeze linear growth at level 100 value
		const range100 = base + (scale * 100);
		// AOE Pokemon get half the range scaling to balance multi-target coverage
		const scaleFactor = isAOE ? (1 / Math.log2(10)) : (2 / Math.log2(10));
		const rangeMultiplier = 1 + Math.log2(level / 100) * scaleFactor;
		return Math.floor(range100 * rangeMultiplier);
	}

	calculateOrbitalAngularSpeed(level) {
		const clampedLevel = Math.max(1, level);
		const degToRad = Math.PI / 180;
		const level1Degrees = 36;
		const level100Degrees = 70;
		const level1000Degrees = 190;
		const level40000Degrees = 980;
		const asymptoticMaxDegrees = 1370;
		const earlyGrowthExponent = 2.07;
		const midGrowthExponent = 1.0;
		const post40000Softness = 2;

		if (clampedLevel <= 100) {
			const t = (clampedLevel - 1) / 99;
			const degrees = level1Degrees + ((level100Degrees - level1Degrees) * t);
			return degrees * degToRad;
		}

		if (clampedLevel <= 1000) {
			const t = Math.max(0, Math.min(1, Math.log(clampedLevel / 100) / Math.log(1000 / 100)));
			const degrees = level100Degrees + ((level1000Degrees - level100Degrees) * Math.pow(t, earlyGrowthExponent));
			return degrees * degToRad;
		}

		if (clampedLevel <= 40000) {
			const t = Math.max(0, Math.min(1, Math.log(clampedLevel / 1000) / Math.log(40000 / 1000)));
			const degrees = level1000Degrees + ((level40000Degrees - level1000Degrees) * Math.pow(t, midGrowthExponent));
			return degrees * degToRad;
		}

		const extraLogLevels = Math.max(0, Math.log2(clampedLevel / 40000));
		const saturation = extraLogLevels / (extraLogLevels + post40000Softness);
		const degrees = level40000Degrees + ((asymptoticMaxDegrees - level40000Degrees) * saturation);
		return degrees * degToRad;
	}

	calculateOrbitalRange(base, scale, level) {
		if (level <= 100) {
			return Math.floor(base + (scale * level));
		}

		const range100 = base + (scale * 100);
		const capMultiplier = 2.0;
		const maxBonus = capMultiplier - 1;
		const logLevels = Math.max(0, Math.log2(level / 100));
		const saturation = logLevels / (logLevels + 5);
		return Math.floor(range100 * (1 + maxBonus * saturation));
	}

	// MOD: Endless orbital scaling - stronger early endless growth, then a smooth soft-cap into absurd hacked levels
	calculateOrbitalCount(baseOrbitals, level) {
		if (!baseOrbitals) return 0;
		if (level <= 100) return baseOrbitals;

		const clampedLevel = Math.max(100, level);
		const level1000Multiplier = 20 / 8;
		const level40000Multiplier = 15;
		const asymptoticMaxMultiplier = 29;
		const earlyGrowthExponent = 2.07;
		const midGrowthExponent = 1.0;
		const post40000Softness = 2;

		if (clampedLevel <= 1000) {
			const t = Math.max(0, Math.min(1, Math.log(clampedLevel / 100) / Math.log(1000 / 100)));
			const multiplier = 1 + ((level1000Multiplier - 1) * Math.pow(t, earlyGrowthExponent));
			return Math.max(baseOrbitals, Math.round(baseOrbitals * multiplier));
		}

		if (clampedLevel <= 40000) {
			const t = Math.max(0, Math.min(1, Math.log(clampedLevel / 1000) / Math.log(40000 / 1000)));
			const multiplier = level1000Multiplier + ((level40000Multiplier - level1000Multiplier) * Math.pow(t, midGrowthExponent));
			return Math.max(baseOrbitals, Math.round(baseOrbitals * multiplier));
		}

		const extraLogLevels = Math.max(0, Math.log2(clampedLevel / 40000));
		const saturation = extraLogLevels / (extraLogLevels + post40000Softness);
		const multiplier = level40000Multiplier + ((asymptoticMaxMultiplier - level40000Multiplier) * saturation);
		return Math.max(baseOrbitals, Math.round(baseOrbitals * multiplier));
	}

	getOriginalData() {
	    if (this.specie?.key) {
	        return {
	            specieKey: this.specie.key,
	            lvl: this.lvl,
	            targetMode: this.targetMode,
	            adn: this.adn,
	            favorite: this.favorite,
	            item: this.item,
	            alias: this.alias,
	            isShiny: this.isShiny,
	            hideShiny: this.hideShiny,
	            isMega: this.isMega,
	            isReset: this.isReset,
	            skin: this.skin,
	            extra: this.extra,
	            acquisitionDate: this.acquisitionDate,
	            stadistics: this.stadistics,
	            hasCustomSkin: this.hasCustomSkin,
	            unownForm: this.unownForm,
	            tilePosition: this.tilePosition // MOD: Persist tower placement
	        };
	    } else {
	        return {
	            specie: this.specie,
	            lvl: this.lvl,
	            targetMode: this.targetMode,
	            adn: this.adn,
	            favorite: this.favorite,
	            item: this.item,
	            alias: this.alias,
	            isShiny: this.isShiny,
	            hideShiny: this.hideShiny,
	            isMega: this.isMega,
	            isReset: this.isReset,
	            skin: this.skin,
	            extra: this.extra,
	            acquisitionDate: this.acquisitionDate,
	            stadistics: this.stadistics,
	            hasCustomSkin: this.hasCustomSkin,
	            unownForm: this.unownForm,
	            tilePosition: this.tilePosition // MOD: Persist tower placement
	        };
	    }
	}

	static fromOriginalData(data, main) {
	    let specie = null;

	    if (data.specieKey) {
	        specie = pokemonData[data.specieKey];
	        if (!specie) {
	            if (data.specie) specie = data.specie;
	        }
	    } else if (data.specie) {
	        const mapped = findSpecieInCatalog(data.specie);
	        if (mapped) {
	            specie = mapped;
	        } else {
	            specie = data.specie;
	        }
	    }

	    const pokemon = new Pokemon(
	        specie,
	        data.lvl,
	        data.targetMode,
	        main,
	        data.adn,
	        data.favorite,
	        data.item,
	        data.alias,
	        data.isShiny,
	        data.hideShiny,
	        data.isMega,
	        data.isReset,
	        data.skin,
	        data.extra,
	        data.acquisitionDate ?? Date.now(),
	        data.stadistics,
	        data.hasCustomSkin ?? false,
	        data.unownForm
	    );
	    // MOD: Restore saved tower placement position
	    pokemon.tilePosition = data.tilePosition ?? -1;
	    return pokemon;
	}

	changeTargetMode(mode) {
		this.targetMode = mode;
		if (this.isDeployed) {
            const tower = this.main.area.towers.find(t => t.pokemon === this);
            if (tower) tower.targetMode = mode;
        }
	}

	levelUp() {
		// MOD: No level cap - remove the level 100 cap check
        this.lvl++;
        if (this.lvl >= this.specie.evolution?.level && this.id != 95) {
	if (this.id != 76) this.updateSpecie(this.specie.evolution.pokemon);
	else {
        		if (this.main.utility.isBetweenHours(8, 18)) this.updateSpecie('lycanrocDay');
        		else this.updateSpecie('lycanrocNight');
        	}

        	if (this.id === 124 && !this.isReset) {
        		this.main.UI.getSecret('shedinja');
        	}
        }

        if (this.lvl >= this.specie.evolution?.level && this.id == 95 && (this.item?.id == 'inverter' || this.isReset)) {
        	this.updateSpecie(this.specie.evolution.pokemon);
        }

        this.updateStats();
        this.setCost();

		if (this.lvl > this.main.player.stats.highestPokemonLevel) this.main.player.stats.highestPokemonLevel = this.lvl;
		if (!this.isReset) this.main.player.stats.totalPokemonLevel++;

		this.form = (this.specie.form) ? this.specie.key : false;
		if (this.id == 70 && this.adn != undefined) this.transformADN();

        if (this.isDeployed) {
            const tower = this.main.area.towers.find(t => t.pokemon === this);
            if (tower) {
	tower.updateStatsFromPokemon();
	if (this.id == 61) {
		            if (tower.tile.land == 2) tower.updateTowerSprite(tower.pokemon.sprite.imageGrass, tower.pokemon.sprite.framesGrass, tower.pokemon.specie.projectileGrass);
		            else if (tower.tile.land == 3) tower.updateTowerSprite(tower.pokemon.sprite.imageWater, tower.pokemon.sprite.framesWater, tower.pokemon.specie.projectileWater);
		            else if (tower.tile.land == 4) tower.updateTowerSprite(tower.pokemon.sprite.imageMountain, tower.pokemon.sprite.framesMountain, tower.pokemon.specie.projectileMountain);
		        }
                if (typeof this.main.area.recalculateAuras === 'function') {
                    this.main.area.recalculateAuras();
                }
            }
        }

        // if (this.lvl == 100) this.main.player.unlockAchievement(2);

        if (this.item?.id === 'wacanBerry' && this.specie.key !== 'charjabug') this.retireItem();
        if (this.lvl > 50 && this.item?.id === 'eviolite' && this.main?.area?.inChallenge?.lvlCap !== 50) this.retireItem();
    }

	// MOD: Endless mode cost scaling - costs continue scaling past level 100
	// Levels 1-100: Use vanilla formula WITH vanilla caps (100k or 150k for veryHigh)
	// Levels 101+: Cost = (previous ├ù 1.02) + 8000, capping at 1 billion
	setCost() {
		const vanillaCap = this.specie.costScale === 'veryHigh' ? 150000 : 100000;

		// Calculate vanilla cost at the effective level (capped at 100 for formula)
		const effectiveLevel = Math.min(this.lvl, 100);
		let baseCost;

		if (this.specie.costScale === 'low') {
			baseCost = Math.ceil(27 * Math.pow(1.12, effectiveLevel)) - 11;
		} else if (this.specie.costScale === 'mid') {
			baseCost = Math.ceil(35 * Math.pow(1.12, effectiveLevel)) + ((effectiveLevel - 1) * 5);
		} else if (this.specie.costScale === 'high') {
			baseCost = Math.ceil(51 * Math.pow(1.12, effectiveLevel)) + (effectiveLevel * 3) - 1;
		} else if (this.specie.costScale === 'veryHigh') {
			baseCost = Math.ceil(51 * Math.pow(1.12, effectiveLevel)) + (effectiveLevel * 3) - 1;
		} else {
			baseCost = vanillaCap;
		}

		// Apply vanilla cap for levels 1-99
		baseCost = Math.min(vanillaCap, baseCost);

		// MOD: For levels >= 100, apply endless scaling from the capped level 100 cost
		if (this.lvl >= 100) {
			const excessLevels = this.lvl - 99;
			for (let i = 0; i < excessLevels; i++) {
				baseCost = Math.floor(baseCost * 1.02) + 8000;
			}
		}

		this.cost = this.isReset ? 0 : Math.min(1000000000, baseCost);
	}

	checkCost(num) {
		if (this.isReset) return 0;
		let totalCost = 0;
		const vanillaCap = this.specie.costScale === 'veryHigh' ? 150000 : 100000;

		for (let i = 0; i < num; i++) {
			const checkLevel = this.lvl + i;
			const effectiveLevel = Math.min(checkLevel, 100);
			let levelCost;

			if (this.specie.costScale === 'low') {
				levelCost = Math.ceil(27 * Math.pow(1.12, effectiveLevel)) - 11;
			} else if (this.specie.costScale === 'mid') {
				levelCost = Math.ceil(35 * Math.pow(1.12, effectiveLevel)) + ((effectiveLevel - 1) * 5);
			} else if (this.specie.costScale === 'high') {
				levelCost = Math.ceil(51 * Math.pow(1.12, effectiveLevel)) + (effectiveLevel * 3) - 1;
			} else if (this.specie.costScale === 'veryHigh') {
				levelCost = Math.ceil(51 * Math.pow(1.12, effectiveLevel)) + (effectiveLevel * 3) - 1;
			} else {
				levelCost = vanillaCap;
			}

			// Apply vanilla cap for levels 1-99
			levelCost = Math.min(vanillaCap, levelCost);

			// MOD: Add endless scaling for levels >= 100
			// (cost at level 100 is cost to reach 101, so scaling starts here)
			if (checkLevel >= 100) {
				const excessLevels = checkLevel - 99;
				for (let j = 0; j < excessLevels; j++) {
					levelCost = Math.floor(levelCost * 1.02) + 8000;
				}
			}

			totalCost += Math.min(1000000000, levelCost);
		}

		return totalCost;
	}

	updateStats() {
		let level = this.lvl;
		if (typeof this.main?.area?.inChallenge.lvlCap === 'number') level = Math.min(this.lvl, this.main.area.inChallenge.lvlCap);

		// MOD: Use asymptotic/endless scaling for all stats
		// AOE Pokemon get slower speed decay (4x) and slower range growth (2x)
		const isAOE = this.attackType === 'area';
		const isOrbital = this.attackType === 'orbital';
		this.speed = this.calculateAsymptoticSpeed(this.specie.speed.base, this.specie.speed.scale, level, isAOE);
		this.orbitalSpeed = isOrbital ? this.calculateOrbitalAngularSpeed(level) : 0;
		this.power = Math.floor(this.specie.power.base + (this.specie.power.scale * level));
		this.range = isOrbital
			? this.calculateOrbitalRange(this.specie.range.base, this.specie.range.scale, level)
			: this.calculateEndlessRange(this.specie.range.base, this.specie.range.scale, level, isAOE);
		this.critical = this.calculateEndlessCrit(this.specie.critical.base, this.specie.critical.scale, level);
		this.orbital = this.calculateOrbitalCount(this.specie.orbital ?? 0, level);
	}

	setStatsLevel(level = 50) {
		const isAOE = this.attackType === 'area';
		const isOrbital = this.attackType === 'orbital';
		this.speed = this.calculateAsymptoticSpeed(this.specie.speed.base, this.specie.speed.scale, level, isAOE);
		this.orbitalSpeed = isOrbital ? this.calculateOrbitalAngularSpeed(level) : 0;
		this.power = Math.floor(this.specie.power.base + (this.specie.power.scale * level));
		this.range = isOrbital
			? this.calculateOrbitalRange(this.specie.range.base, this.specie.range.scale, level)
			: this.calculateEndlessRange(this.specie.range.base, this.specie.range.scale, level, isAOE);
		this.critical = this.calculateEndlessCrit(this.specie.critical.base, this.specie.critical.scale, level);
		this.orbital = this.calculateOrbitalCount(this.specie.orbital ?? 0, level);
	}

	updateSpecie(specieName) {
		if (specieName === undefined) return;
		const newSpecie = pokemonData[specieName];
		this.specie = newSpecie;

		this.ricochet = newSpecie?.ricochet ?? 0;
		this.orbital = this.calculateOrbitalCount(newSpecie?.orbital ?? 0, this.lvl);
		this.streamAngle = newSpecie?.streamAngle ?? 0;
		
		this.bombardmentArea = newSpecie?.bombardmentArea ?? 0;
		this.bombardmentSplash = newSpecie?.bombardmentSplash ?? 0;

		this.sprite = JSON.parse(JSON.stringify(newSpecie.sprite));
    
		this.name = newSpecie.name;
		this.ability = newSpecie.ability;
		this.tiles = newSpecie.tiles;
		this.projectile = newSpecie.projectile;
		this.rangeType = newSpecie.rangeType;
		this.attackType = newSpecie.attackType;
		if (this.attackType === 'area') {
		    this.changeTargetMode('area');
		} else if (this.attackType === 'single' && this.targetMode === 'area') {
		    this.changeTargetMode('first');
		}

		this.form = (this.specie.form) ? this.specie.key : false;

		this.updateStats(); 
		this.setCost();

		if (this.item && !this.item?.megaStone && this.main?.itemController && !this.main.itemController.canEquip(this.item, this)) this.retireItem();
		if (this.isShiny) this.setShiny();
		if (this.hasCustomSkin) this.setCustomSkin();
		this.updateItemFormSprite();
		if (this.main.boxScene.isOpen) this.main.boxScene.update();
		if (this.main.area.map.id === 35) this.main.area.updateChessPieces();
		if (this.isDeployed) {
   		 	const tower = this.main.area.towers.find(t => t.pokemon === this);

		    if (tower) {

		        tower.updateStatsFromPokemon();

		        tower.attackCooldown = tower.speed;

		        if (tower.pulse) {
		            tower.pulse.active = false;
		        }

		        tower.orbital = this.orbital;

		        if (this.attackType === 'orbital') {
		            tower.spawnOrbitales();
		        } else {
		            tower.projectiles = [];
		        }

		        if (typeof this.main.area.recalculateAuras === 'function') {
		            this.main.area.recalculateAuras();
		        }
		    }
		}
	}

	transformADN(targetModeOld = 'first') {
		// MOD: Refresh Ditto from the current lead slot before transforming.
		if (this.main?.team?.pokemon) {
			const firstSlot = this.main.team.pokemon[0];
			if (firstSlot && firstSlot !== this) this.adn = firstSlot.specie;
			else if (!firstSlot || firstSlot === this) this.adn = pokemonData['ditto'];
		}
		if (this.adn?.base) this.adn = pokemonData[this.adn.base];

		if (['aura', 'invisible', 'area', 'curseable', 'bombardment'].includes(targetModeOld)) targetModeOld = 'first';
		this.sprite = JSON.parse(JSON.stringify(this.adn.sprite));
		if (this.adn.id == 70 && this.isShiny) this.setShiny();
		if (this.hasCustomSkin) this.setCustomSkin();

		this.ability = this.adn.ability;
		this.tiles = this.adn.tiles;
		this.projectile = this.adn.projectile;
		this.rangeType = this.adn.rangeType;
		this.attackType = this.adn.attackType;

		let level = this.lvl;
		if (typeof this.main?.area?.inChallenge.lvlCap === 'number') level = Math.min(this.lvl, this.main.area.inChallenge.lvlCap);

		const isAOE = this.attackType === 'area';
		const isOrbital = this.attackType === 'orbital';
		this.speed = this.calculateAsymptoticSpeed(this.adn.speed.base, this.adn.speed.scale, level, isAOE);
		this.orbitalSpeed = isOrbital ? this.calculateOrbitalAngularSpeed(level) : 0;
		this.power = Math.floor(this.adn.power.base + (this.adn.power.scale * level));
		this.range = isOrbital
			? this.calculateOrbitalRange(this.adn.range.base, this.adn.range.scale, level)
			: this.calculateEndlessRange(this.adn.range.base, this.adn.range.scale, level, isAOE);

		//HABILIDADES
		this.ricochet = this.adn.ricochet ?? 0;
		this.orbital = this.calculateOrbitalCount(this.adn.orbital ?? 0, level);
		this.streamAngle = this.adn.streamAngle ?? 0;
		this.bombardmentArea = this.adn.bombardmentArea ?? 0;
		this.bombardmentSplash = this.adn.bombardmentSplash ?? 0;

		this.innerRange = this.adn.range.inner;
		this.critical = this.calculateEndlessCrit(this.adn.critical.base, this.adn.critical.scale, level);

		this.damageDealt = 0;
		this.trueDamageDealt = 0;

		if (this.attackType == 'area') this.targetMode = 'area';
		if (this.attackType == 'bombardment') this.targetMode = 'bombardment';
		// else if (
		// 	this.ability.id == 'quadraShot' || this.ability.id == 'tripleShot' || this.ability.id == 'doubleShot' ||
		// 	this.ability.id == 'curseDoubleShot' || this.ability.id == 'cradily' || this.ability.id == 'octaShot'
		// ) this.targetMode = 'available';
		else if (this.attackType == 'aura') this.targetMode = 'aura';
		else if (['illuminate', 'illuminateBuff', 'frisk', 'vigilantFrisk', 'moongeistBeam', 'grimNeigh', 'scrappy'].includes(this.ability.id)) this.targetMode = 'invisible';
		else if (this.ability.id == 'burn') this.targetMode = 'notBurned';
		else if (this.ability.id == 'spinda') this.targetMode = 'random';
		else if (this.ability.id == 'curse') this.targetMode = 'curseable';
		else this.targetMode = targetModeOld;
	}

	equipItem(item) {
	    if (item?.equipedBy != undefined && this.main.game.stopped) {
	        playSound('pop0', 'ui');
	        return;
	    }

		this.ensureMegaStone();

	    // comprobar si el objeto puede equiparse en la forma base ntes de retirar la megapiedra.
	    if (this.isMega && this.item?.megaStone && !item?.megaStone) {
	        const baseSpecie = this.baseSpecie ??  pokemonData[this.specie?.base];

	        if (baseSpecie && this.main?.itemController) {
	            // Crear una representación temporal del mon en su forma normal, sin modificar el Pokémon real.
	            const basePokemon = Object.create(this);

	            Object.assign(basePokemon, {
	                specie: baseSpecie,
	                ability: baseSpecie.ability,
	                tiles: baseSpecie.tiles,
	                projectile: baseSpecie.projectile,
	                rangeType: baseSpecie.rangeType,
	                attackType: baseSpecie.attackType,
	                form: baseSpecie.form ? baseSpecie.key : false,
	                isMega: false,
	                item: null
	            });

	            if (!this.main.itemController.canEquip(item, basePokemon)) {
	                playSound('pop0', 'ui');
	                return this.retireItem();
	            }
	        }
	    }

	    this.retireItem();

		if (item?.equipedBy != undefined && this.ability.id != 'magician') {
			const pokes = [...this.main.team.pokemon, ...this.main.box.pokemon];
			const pokeWhitItem = pokes.find(poke => poke.id == item.equipedBy);
			if (
				pokeWhitItem.isDeployed &&
				[
					'silphScope', 'airBalloon', 'heavyDutyBoots', 'dampMulch', 'assaultVest', 'twistedSpoon',
                    'subwoofer', 'mitsuesCocktail', 'blimpKeys', 'pokeSkates', 'escapeRope'
				].includes(item?.id)
			) {
				playSound('pop0', 'ui')
				return;
			}
			pokeWhitItem.retireItem();
		}
		playSound('equip', 'ui');
		this.item = item;

		if (this.ability.id != 'magician') this.item.equipedBy = this.id;
		this.updateItemFormSprite();

		if (item.id == 'strangeIdol' && this.specie.key === 'corsola' && !this.main.player.secrets.corsolaGalar) {
			this.main.player.secrets.corsolaGalar = true;
			this.main.UI.getSecret('corsolaGalar');
		}

		if (item.id == 'poisonBarb' && this.specie.key === 'weavile' && !this.main.player.secrets.sneaselHisui) {
			this.main.player.secrets.sneaselHisui = true;
			this.main.UI.getSecret('sneaselHisui');
		}

		if (item.id == 'icyRock' && this.specie.key === 'sandslash' && !this.main.player.secrets.sandshrewAlola) {
			this.main.player.secrets.sandshrewAlola = true;
			this.main.UI.getSecret('sandshrewAlola');
		}

		if (item.id == 'ancientSword' && this.specie.key === 'samurott' && !this.main.player.secrets.samurottHisui) {
			this.main.player.secrets.samurottHisui = true;
			this.main.UI.getSecret('samurottHisui');
		}

		if (item.id == 'inverter' && this.lvl >= 30 && this.id == 95 && this.specie.evolution) {
			this.updateSpecie(this.specie.evolution.pokemon);
		}

		if (
			this.isDeployed &&
			this.item.id == 'silphScope' &&
			(this.ability.id !== 'scrappy' && this.ability.id !== 'frisk' && this.ability.id !== 'moongeistBeam' && this.ability.id !== 'grimNeigh' && this.ability.id !== 'vigilantFrisk' && this.ability.id !== 'illuminate' && this.ability.id !== 'illuminateBuff')
		) {
			const index = this.main.area.towers.findIndex((tower) => tower.pokemon == this);
			this.main.area.towers[index].revealInvisible = true;
		}

		if (
			this.item.id == 'inverter' &&
			this.specie.key == 'malamar'
		) {
			this.innerRange = 150;
			this.range = 300;
			this.rangeType = 'donut';
		}

		if (
			this.isDeployed &&
			['dampRock', 'smoothRock', 'icyRock', 'heatRockWeather', 'charizarditeY', 'roomService'].includes(this.item.id)
		) {
			this.main.area.checkWeather()
		}

		if (
			this.isDeployed &&
			this.specie?.orbital > 0
		) {
			this.main.area.towers.forEach(t => {
				if (t.pokemon == this) t.spawnOrbitales();
			});
		}

		if (item?.megaStone) this.addMegaStone(item?.megaPos);
		if (this.item?.id == 'silphScope') this.targetMode = 'invisible';
		this.main.UI.update();
		if (this.item?.id === 'wacanBerry' && this.specie.key !== 'charjabug') this.retireItem();
        if (this.lvl > 50 && this.item?.id === 'eviolite' && this.main?.area?.inChallenge?.lvlCap !== 50) this.retireItem();
	}

	retireItem() {
		if (this.item != null) {
			let oldItemID = this.item.id;

			if (this.ability.id != 'magician') this.item.equipedBy = undefined;

			if (
				this.isDeployed &&
				this.item.id == 'silphScope' &&
				(this.ability.id !== 'scrappy' && this.ability.id !== 'frisk' && this.ability.id !== 'moongeistBeam' && this.ability.id !== 'grimNeigh' && this.ability.id !== 'vigilantFrisk' && this.ability.id !== 'illuminate' && this.ability.id !== 'illuminateBuff')
			) {
				const index = this.main.area.towers.findIndex((tower) => tower.pokemon == this);
				this.main.area.towers[index].revealInvisible = false;
			}

			if (
				this.item.id == 'inverter' &&
				this.specie.key == 'malamar'
			) {
				this.innerRange = 0;
				this.range = Math.floor(this.specie.range.base + (this.specie.range.scale * this.lvl));
				this.rangeType = 'circle';
			}

			if (
				this.isDeployed &&
				this.item.id == 'boiledEgg'
			) {
				const index = this.main.area.towers.findIndex((tower) => tower.pokemon == this);
				if (this.main.area.towers[index].feathers > 20) this.main.area.towers[index].feathers = 20;
			}

			if (this.isMega) this.removeMegaStone();
			if (this.item.id === 'silphScope') {
				this.targetMode = 'first';
				if (['frisk', 'vigilantFrisk', 'moongeistBeam', 'grimNeigh'].includes(this.ability.id)) this.targetMode = 'invisible';
			}
			if (this.item.id === 'ringTarget' || this.id == 53) this.targetMode = 'random';
			this.item = null;
			this.updateItemFormSprite();

            if (oldItemID === 'jadeOrb' && this.isDeployed && this.attackType === 'orbital') {
                const tower = this.main?.area?.towers?.find(t => t.pokemon === this);
                tower?.spawnOrbitales();
            }

			if (['roomService', 'dampRock', 'smoothRock', 'icyRock', 'heatRockWeather'].includes(oldItemID)) {
				this.main.area.checkWeather();
			}

			this.main.UI.update();
		}
	}

	updateItemFormSprite() {
		const speciesKey = this.specie?.key;
		if (speciesKey !== 'zacian' && speciesKey !== 'zamazenta') return;

		let formName = null;
		if (speciesKey === 'zacian' && this.item?.id === 'ancientSword') formName = 'zacianSword';
		if (speciesKey === 'zamazenta' && this.item?.id === 'ancientShield') formName = 'zamazentaShield';

		const spriteSource = formName || this.skin == null || this.isMega
			? this.specie.sprite
			: this.skin;
		this.sprite = JSON.parse(JSON.stringify(spriteSource));

		if (formName) {
			this.sprite.base = this.sprite.base.replace(
				/\/(?:zacian|zamazenta)\.png$/,
				`/${formName}.png`
			);
			this.sprite.image = this.sprite.image.replace(
				/\/(?:zacian|zamazenta)-idle\.png$/,
				`/${formName}-idle.png`
			);
		}

		if (this.isShiny && !this.hideShiny) this.setShiny();
		if (this.hasCustomSkin && !formName) this.setCustomSkin();

		if (this.isDeployed) {
			const tower = this.main.area.towers.find(t => t.pokemon === this);
			if (tower) tower.updateTowerSprite();
		}
	}

	addMegaStone(pos) {
		if (this.specie.mega == undefined) return this.retireItem();
		if (this.main.player.megaInTeam) this.findMega();
		this.baseSpecie = this.specie;
		this.isMega = true;
		this.main.player.megaInTeam = true;

		this.updateSpecie(this.specie.mega[pos]);

		if (this.isDeployed) {
            const tower = this.main.area.towers.find(t => t.pokemon === this);

            if (tower) {
            	if (tower.pokemon.id == 16) tower.ricochet = 2;
            	if (tower.pokemon.id == 138) tower.abilityField = 'corrosionMega';
            	tower.updateStatsFromPokemon();
                if (typeof this.main.area.recalculateAuras === 'function') {
                    this.main.area.recalculateAuras();
                }
                if (tower.pokemon.id == 245) this.main.area.checkWeather();
            }

            if (this.attackType === 'bombardment') tower.rerollBombardZone();
        }

        this.main.area.checkWeather();
	}

	removeMegaStone() {
		this.isMega = false;
		this.main.player.megaInTeam = false;
		this.updateSpecie(this.specie.base);

		if (this.isDeployed) {
            const tower = this.main.area.towers.find(t => t.pokemon === this);
            if (tower) {
            	if (tower.pokemon.id == 16) tower.ricochet = 0;
            	if (tower.pokemon.id == 138) tower.abilityField = false;
            	if (tower.pokemon.id == 11 && tower.tile.land === 4) {
            		const index = this.main.area.towers.findIndex(tower => tower.pokemon === this);
            		if (index !== -1) {
						this.main.area.towers[index].tile.tower = false;
						this.main.area.towers.splice(index, 1);
						this.isDeployed = false;
						this.tilePosition = -1;
					}
            	}

            	tower.updateStatsFromPokemon();
            	if (tower?.pokemon?.id == 145 || tower?.pokemon?.id == 245 || tower?.pokemon?.id == 0) this.main.area.checkWeather();
                if (typeof this.main.area.recalculateAuras === 'function') {
                    this.main.area.recalculateAuras();
                }

                if (this.attackType === 'bombardment') tower.rerollBombardZone();
            }
        }
	}

	ensureMegaStone() {
		const baseSpecie = pokemonData[this.specie?.base];
		const isMegaForm = baseSpecie?.mega?.includes(this.specie?.key) ?? false;
		if (!this.isMega && !isMegaForm) return true;

		const hasMatchingMegaStone =
			this.item?.megaStone === true &&
			baseSpecie?.mega?.[this.item.megaPos] === this.specie.key;

		if (hasMatchingMegaStone) {
			this.isMega = true;
			this.baseSpecie = baseSpecie;
			this.main.player.megaInTeam = true;
			return true;
		}

		this.removeMegaStone();
		if (this.item?.megaStone) this.retireItem();

		return false;
	}

	findMega() {
		let pokemon = [...this.main.team.pokemon, ...this.main.box.pokemon];
		pokemon.forEach(poke => {
			poke.ensureMegaStone();
			if (poke.isMega) poke.retireItem();
		})
	}

	toggleShiny() {
		this.hideShiny =! this.hideShiny;
		this.setShiny();
	}

	setShiny() {
		if (this.id == 70 && this.adn && this.adn.id != 70) return; // FIX: vanilla uses ?.id which blocks shiny for untransformed Ditto
	    const replacePath = (p) => {
	        if (typeof p !== 'string') return p;

	        if (this.hideShiny) {
	            return p.replace(/\/shiny\//g, '/normal/');
	        } else {
	            return p.replace(/\/normal\//g, '/shiny/');
	        }
	    };

	    for (const key in this.sprite) {
	        if (!Object.prototype.hasOwnProperty.call(this.sprite, key)) continue;
	        if (typeof this.sprite[key] === 'string') {
	            this.sprite[key] = replacePath(this.sprite[key]);
	        }
	    }

	    if (this.isDeployed) {
	        const tower = this.main.area.towers.find(t => t.pokemon === this);
	        if (tower) {
	            tower.updateStatsFromPokemon();

	            if (this.id == 61) {
	                if (tower.tile.land == 2 || (tower.tile.land == 1 && tower.pokemon?.item?.id == 'fertiliser'))
	                    tower.updateTowerSprite(this.sprite.imageGrass, this.sprite.framesGrass, this.specie.projectileGrass);
	                else if (tower.tile.land == 3 || (tower.tile.land == 1 && tower.pokemon?.item?.id == 'squirtBottle'))
	                    tower.updateTowerSprite(this.sprite.imageWater, this.sprite.framesWater, this.specie.projectileWater);
	                else if (tower.tile.land == 4 || (tower.tile.land == 1 && tower.pokemon?.item?.id == 'hikingKit'))
	                    tower.updateTowerSprite(this.sprite.imageMountain, this.sprite.framesMountain, this.specie.projectileMountain);
	            }

	            if (typeof this.main.area.recalculateAuras === 'function') {
	                this.main.area.recalculateAuras();
	            }
	        }
	    }
	}

	setCustomSkin() {
		//if (this.isMega) return;

		const replacePath = (p) => {
			if (typeof p !== 'string') return p;
			return p.replace(/\/(?:skin\/)*(normal|shiny)\//, '/skin/$1/');
		};

		for (const key in this.sprite) {
			if (!Object.prototype.hasOwnProperty.call(this.sprite, key)) continue;
			if (typeof this.sprite[key] === 'string') this.sprite[key] = replacePath(this.sprite[key]);
		}

		if (this.isDeployed) {
			const tower = this.main.area.towers.find(t => t.pokemon === this);

			if (tower) {
				tower.updateStatsFromPokemon();

				if (this.id == 61) {
					if (tower.tile.land == 2 || (tower.tile.land == 1 && tower.pokemon?.item?.id == 'fertiliser')) {
						tower.updateTowerSprite(this.sprite.imageGrass, this.sprite.framesGrass, this.specie.projectileGrass);
					} else if (tower.tile.land == 3 || (tower.tile.land == 1 && tower.pokemon?.item?.id == 'squirtBottle')) {
						tower.updateTowerSprite(this.sprite.imageWater, this.sprite.framesWater, this.specie.projectileWater);
					} else if (tower.tile.land == 4 || (tower.tile.land == 1 && tower.pokemon?.item?.id == 'hikingKit')) {
						tower.updateTowerSprite(this.sprite.imageMountain, this.sprite.framesMountain, this.specie.projectileMountain);
					}
				}

				if (typeof this.main.area.recalculateAuras === 'function') {
					this.main.area.recalculateAuras();
				}
			}
		}
		if ((this.specie?.key === 'zacian' && this.item?.id === 'ancientSword') ||
			(this.specie?.key === 'zamazenta' && this.item?.id === 'ancientShield')) {
			this.updateItemFormSprite();
		}
	}

	removeCustomSkin() {
		const replacePath = (p) => {
			if (typeof p !== 'string') return p;
			return p.replace(/\/(?:skin\/)+(normal|shiny)\//, '/$1/');
		};

		for (const key in this.sprite) {
			if (!Object.prototype.hasOwnProperty.call(this.sprite, key)) continue;
			if (typeof this.sprite[key] === 'string') this.sprite[key] = replacePath(this.sprite[key]);
		}

		if (this.id === 249) this.projectile = this.specie.projectile;

		if (this.isDeployed) {
			const tower = this.main.area.towers.find(t => t.pokemon === this);

			if (tower) {
				tower.updateStatsFromPokemon();

				if (this.id == 61) {
					if (tower.tile.land == 2 || (tower.tile.land == 1 && tower.pokemon?.item?.id == 'fertiliser')) {
						tower.updateTowerSprite(this.sprite.imageGrass, this.sprite.framesGrass, this.specie.projectileGrass);
					} else if (tower.tile.land == 3 || (tower.tile.land == 1 && tower.pokemon?.item?.id == 'squirtBottle')) {
						tower.updateTowerSprite(this.sprite.imageWater, this.sprite.framesWater, this.specie.projectileWater);
					} else if (tower.tile.land == 4 || (tower.tile.land == 1 && tower.pokemon?.item?.id == 'hikingKit')) {
						tower.updateTowerSprite(this.sprite.imageMountain, this.sprite.framesMountain, this.specie.projectileMountain);
					}
				}

				if (typeof this.main.area.recalculateAuras === 'function') {
					this.main.area.recalculateAuras();
				}
			}
		}
	}

	toggleCustomSkin() {
	    if (this.hasCustomSkin) {
	        this.removeCustomSkin();
	        this.hasCustomSkin = false;
	    } else {
	        this.hasCustomSkin = true;
	        this.setCustomSkin();
	    }
	}

	updateUnownSprite(alias = this.alias) {
	    if (this.specie?.key !== 'unown') return;

	    const aliasLetter = String(alias ?? '').trim().toUpperCase();
	    const defaultLetter = String(this.main.player?.unownLetter || 'A').trim().toUpperCase();
	    if (/^[A-Z!?]$/.test(aliasLetter)) this.unownForm = aliasLetter;
	    if (!/^[A-Z!?]$/.test(this.unownForm ?? '')) {
	        this.unownForm = /^[A-Z!?]$/.test(defaultLetter) ? defaultLetter : 'A';
	    }
	    const letter = this.unownForm;

	    if (!/^[A-Z!?]$/.test(letter)) return;
	    this.sprite = JSON.parse(JSON.stringify(this.baseSprite));

	    const form = letter === '!'
	        ? 'exclamation'
	        : letter === '?'
	            ? 'question'
	            : letter.toLowerCase();

	    const updateSprite = sprite => {
	        if (!sprite) return;

	        if (typeof sprite.base === 'string') {
	            sprite.base = sprite.base.replace(
	                /unown-[a-z!?]+(?=\.png$)/i,
	                `unown-${form}`
	            );
	        }

	        if (typeof sprite.image === 'string') {
	            sprite.image = sprite.image.replace(
	                /unown-[a-z!?]+(?=-idle\.png$)/i,
	                `unown-${form}`
	            );
	        }
	    };

	    updateSprite(this.sprite);

	    if (this.isShiny && !this.hideShiny) {
	        for (const key in this.sprite) {
	            if (Object.prototype.hasOwnProperty.call(this.sprite, key) && typeof this.sprite[key] === 'string') {
	                this.sprite[key] = this.sprite[key].replace(/\/normal\//g, '/shiny/');
	            }
	        }
	    }

	    if (this.isDeployed) {
	        const tower = this.main.area.towers.find(t => t.pokemon === this);
	        if (tower) tower.updateTowerSprite();
	    }
	}

	resetPokemon() {
		const oldTarget = this.targetMode;

		this.isReset = true;

		this.lvl = 1;
		let newSpecie = undefined
		Object.entries(pokemonData).forEach((entries) => {
			if (entries[1].id === this.id && newSpecie === undefined) newSpecie = entries[1].key;
		})
		this.updateSpecie(newSpecie);
		if (this.id == 70) this.transformADN(oldTarget);
		if (!this.main.itemController.canEquip(this.item, this)) this.retireItem();
	}

}

function arraysEqual(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b)) return false;
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
        if (a[i] !== b[i]) return false;
    }
    return true;
}

export function findSpecieInCatalog(oldSpecie) {
    if (!oldSpecie) return null;

    for (const key in pokemonData) {
        const s = pokemonData[key];
        if (oldSpecie.sprite && s.sprite) {
            if (oldSpecie.sprite.base && s.sprite.base && oldSpecie.sprite.base === s.sprite.base) return s;
            if (oldSpecie.sprite.image && s.sprite.image && oldSpecie.sprite.image === s.sprite.image) return s;
        }
    }

    const oldName0 = (oldSpecie.name && oldSpecie.name[0]) ? String(oldSpecie.name[0]).toLowerCase() : null;
    if (oldName0) {
        for (const key in pokemonData) {
            const s = pokemonData[key];
            const sName0 = (s.name && s.name[0]) ? String(s.name[0]).toLowerCase() : null;
            if (sName0 && sName0 === oldName0) return s;
        }
    }

    let best = null;
    let bestScore = 0;
    for (const key in pokemonData) {
        const s = pokemonData[key];
        let score = 0;

        if (oldSpecie.id !== undefined && s.id !== undefined && oldSpecie.id === s.id) score += 1;
        if (oldSpecie.rangeType && s.rangeType && oldSpecie.rangeType === s.rangeType) score += 2;
        if (oldSpecie.attackType && s.attackType && oldSpecie.attackType === s.attackType) score += 2;
        if (oldSpecie.projectileSound && s.projectileSound && oldSpecie.projectileSound === s.projectileSound) score += 1;
        if (oldSpecie.costScale && s.costScale && oldSpecie.costScale === s.costScale) score += 1;

        if (Array.isArray(oldSpecie.tiles) && Array.isArray(s.tiles) && arraysEqual(oldSpecie.tiles, s.tiles)) score += 2;

        if (oldSpecie.speed?.base !== undefined && s.speed?.base !== undefined) {
            if (oldSpecie.speed.base === s.speed.base) score += 1;
            else if (Math.abs(oldSpecie.speed.base - s.speed.base) < 50) score += 0.5;
        }
        if (oldSpecie.power?.base !== undefined && s.power?.base !== undefined) {
            if (oldSpecie.power.base === s.power.base) score += 1;
            else if (Math.abs(oldSpecie.power.base - s.power.base) < 5) score += 0.5;
        }

        if (oldSpecie.ability?.id && s.ability?.id && oldSpecie.ability.id === s.ability.id) score += 2;

        if (score > bestScore) {
            bestScore = score;
            best = s;
        }
    }

    if (bestScore >= 4) return best;
    return null;
}
