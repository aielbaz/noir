# Changelog

## [1.1.0](https://github.com/aielbaz/noir/compare/v1.0.3...v1.1.0) (2026-12-31)


### Features

* Lists refresh only after your chosen interval or when you refresh by hand. When a refresh is due, opening the app shows the new lists, never the old ones first
* A Home banner you can step through, with a My list button
* A new focus ring on cards, in place of the zoom
* The player confirms the audio, subtitle or speed you picked
* Short confirmations for My list and Continue watching changes
* Small responses to the remote: buttons dip on OK, lists nudge at their ends, long titles slide


### Bug Fixes

* The remote keeps working when nothing is focused
* Retry is focused on the Movies and Live error screens
* Cards no longer show behind or get cut off by the list header
* Home rows stop in the same place going up and going down


### Performance Improvements

* Lists are downloaded, sorted and searched in the background
* Pictures are requested at the size they are shown
* Holding an arrow key in a grid hides posters and skips the slide until you let go

## [1.0.3](https://github.com/aielbaz/noir/compare/v1.0.2...v1.0.3) (2026-12-06)


### Features

* **player:** calmer, quicker reconnects ([bf22ebc](https://github.com/aielbaz/noir/commit/bf22ebcb47680225852412145433147b7e9ed777))


### Bug Fixes

* **player:** resume from where the stream dropped after a reconnect ([c7683ad](https://github.com/aielbaz/noir/commit/c7683adefa3edde0e8e6cd7f358f44bc04e558ac))
* **search:** open the keyboard on click or OK, and keep it open while the pointer travels to it ([fc9855a](https://github.com/aielbaz/noir/commit/fc9855aa6aa47bf90ec1a8bf9eb57c143cf57a18))


### Performance Improvements

* **home:** lighter startup and list refresh on low-memory TVs ([c1f6dc8](https://github.com/aielbaz/noir/commit/c1f6dc895100a647b5ad2c35d96e8e9a671b6b23))
* **player:** load the player library only when something is played ([3f77a2d](https://github.com/aielbaz/noir/commit/3f77a2d497287085067e11d6ef69745a1b3983db))


### Miscellaneous Chores

* release 1.0.3 ([22b1a11](https://github.com/aielbaz/noir/commit/22b1a11438035d400161683dab5002d012f1d459))

## [1.0.2](https://github.com/aielbaz/noir/compare/v1.0.1...v1.0.2) (2026-11-11)


### Bug Fixes

* **catalog:** Up from the top row always goes to the sort button ([53fe762](https://github.com/aielbaz/noir/commit/53fe7627e7810ab9d8aa1b740209a51a148de50d))
* **home:** focus Watch now as soon as the banner is shown ([977eb63](https://github.com/aielbaz/noir/commit/977eb63fd1149811b227336b34fcc0ff4955b2ef))
* **player:** keep the remote working after the pointer was used ([b4361d8](https://github.com/aielbaz/noir/commit/b4361d8d3aa72cf42dac74838714232b4dd76b43))

## [1.0.1](https://github.com/aielbaz/noir/compare/v1.0.0...v1.0.1) (2026-11-11)


### Bug Fixes

* **home:** refresh lists without reloading open screens; swap the banner only after its image is decoded and the remote is idle ([592b242](https://github.com/aielbaz/noir/commit/592b242722c93bf07b499502a4119fae030e527c))
* **nav:** add a fade behind the sidebar and move the rail closer to the edge ([e020986](https://github.com/aielbaz/noir/commit/e020986d09fa832acc816e9864fe92961893a12e))
* **player:** clearer seeking, simpler controls, Up next card, and a Back hook ([79ae163](https://github.com/aielbaz/noir/commit/79ae1631ffed38bc751a02d16bc4b5a812c86c64))
* **player:** focus the play button when Up or Down wakes the controls; split the player into hooks and components ([16d8f3a](https://github.com/aielbaz/noir/commit/16d8f3ab8e76c2dcd480a13fc4447017a198445b))
* **player:** only the arrows stage a seek; the 10-second buttons, rewind/fast-forward keys and bar clicks jump directly with no cancel notice ([9c7c2d0](https://github.com/aielbaz/noir/commit/9c7c2d0c8271edbeb96e0ecc69436fe956241f81))
* **player:** show how far a direct jump went ([bdc3adb](https://github.com/aielbaz/noir/commit/bdc3adbcb82b36c976c23e64f1997ede87d4985a))
* **player:** the 10-second buttons seek at once instead of waiting to be confirmed ([d8c2495](https://github.com/aielbaz/noir/commit/d8c2495e9c9dd98a49a026e6967d77eb75d02a27))


### Performance Improvements

* **home:** show the banner from list data on a first launch, keep movies with no backdrop (poster shown), and apply updated details in place ([49533e8](https://github.com/aielbaz/noir/commit/49533e8305d6b85dcb15e33beaeb7f1d764c3253))
