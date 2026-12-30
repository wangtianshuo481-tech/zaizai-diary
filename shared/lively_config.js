;(function () {
  // 灵动引擎逐只配置:由 tools/lively_engine.py 的实测眼位/签名层生成,勿手改。
  const CONFIG = {
 "cat": {
  "seed": 1,
  "kind": "species",
  "canvas": [
   512,
   512
  ],
  "eyes": [
   {
    "cx": 0.392578125,
    "cy": 0.44140625,
    "w": 0.103515625,
    "h": 0.1015625
   },
   {
    "cx": 0.6015625,
    "cy": 0.439453125,
    "w": 0.09765625,
    "h": 0.099609375
   }
  ],
  "sigLayer": "tuft_layer.png",
  "blinkAligned": true,
  "hasMouth": true
 },
 "dog": {
  "seed": 2,
  "kind": "species",
  "canvas": [
   512,
   512
  ],
  "eyes": [
   {
    "cx": 0.384765625,
    "cy": 0.41015625,
    "w": 0.095703125,
    "h": 0.10546875
   },
   {
    "cx": 0.615234375,
    "cy": 0.41015625,
    "w": 0.087890625,
    "h": 0.09765625
   }
  ],
  "sigLayer": "ear_layer.png",
  "blinkAligned": true,
  "hasMouth": true
 },
 "koala": {
  "seed": 3,
  "kind": "species",
  "canvas": [
   512,
   512
  ],
  "eyes": [
   {
    "cx": 0.3828125,
    "cy": 0.380859375,
    "w": 0.076171875,
    "h": 0.078125
   },
   {
    "cx": 0.6171875,
    "cy": 0.380859375,
    "w": 0.076171875,
    "h": 0.078125
   }
  ],
  "sigLayer": "ear_layer.png",
  "blinkAligned": true,
  "hasMouth": true
 },
 "hedgehog": {
  "seed": 4,
  "kind": "species",
  "canvas": [
   512,
   512
  ],
  "eyes": [
   {
    "cx": 0.40234375,
    "cy": 0.521484375,
    "w": 0.06640625,
    "h": 0.07421875
   },
   {
    "cx": 0.603515625,
    "cy": 0.51953125,
    "w": 0.060546875,
    "h": 0.072265625
   }
  ],
  "sigLayer": "dome_layer.png",
  "blinkAligned": true,
  "hasMouth": true
 },
 "elephant": {
  "seed": 5,
  "kind": "species",
  "canvas": [
   512,
   512
  ],
  "eyes": [
   {
    "cx": 0.37890625,
    "cy": 0.455078125,
    "w": 0.080078125,
    "h": 0.08984375
   },
   {
    "cx": 0.619140625,
    "cy": 0.455078125,
    "w": 0.072265625,
    "h": 0.083984375
   }
  ],
  "sigLayer": "spoon_layer.png",
  "blinkAligned": true,
  "hasMouth": false
 },
 "owl": {
  "seed": 6,
  "kind": "species",
  "canvas": [
   512,
   512
  ],
  "eyes": [
   {
    "cx": 0.384765625,
    "cy": 0.482421875,
    "w": 0.080078125,
    "h": 0.0859375
   },
   {
    "cx": 0.611328125,
    "cy": 0.48046875,
    "w": 0.078125,
    "h": 0.0859375
   }
  ],
  "sigLayer": "crest_layer.png",
  "blinkAligned": true,
  "hasMouth": false
 },
 "otter": {
  "seed": 7,
  "kind": "species",
  "canvas": [
   512,
   512
  ],
  "eyes": [
   {
    "cx": 0.37890625,
    "cy": 0.453125,
    "w": 0.078125,
    "h": 0.087890625
   },
   {
    "cx": 0.6171875,
    "cy": 0.455078125,
    "w": 0.0703125,
    "h": 0.083984375
   }
  ],
  "sigLayer": "pebble_layer.png",
  "blinkAligned": true,
  "hasMouth": true
 },
 "hamster": {
  "seed": 8,
  "kind": "species",
  "canvas": [
   512,
   512
  ],
  "eyes": [
   {
    "cx": 0.390625,
    "cy": 0.35546875,
    "w": 0.123046875,
    "h": 0.125
   },
   {
    "cx": 0.615234375,
    "cy": 0.369140625,
    "w": 0.0859375,
    "h": 0.095703125
   }
  ],
  "sigLayer": "cheek_layer.png",
  "blinkAligned": true,
  "hasMouth": true
 },
 "parrot": {
  "seed": 9,
  "kind": "species",
  "canvas": [
   512,
   512
  ],
  "eyes": [
   {
    "cx": 0.404296875,
    "cy": 0.474609375,
    "w": 0.076171875,
    "h": 0.0859375
   },
   {
    "cx": 0.59375,
    "cy": 0.4765625,
    "w": 0.0625,
    "h": 0.078125
   }
  ],
  "sigLayer": "fan_layer.png",
  "blinkAligned": true,
  "hasMouth": false
 },
 "spoon_rabbit": {
  "seed": 10,
  "assetRoot": "rabbit",
  "kind": "species",
  "canvas": [
   512,
   512
  ],
  "eyes": [
   {
    "cx": 0.40234375,
    "cy": 0.517578125,
    "w": 0.080078125,
    "h": 0.087890625
   },
   {
    "cx": 0.607421875,
    "cy": 0.51953125,
    "w": 0.07421875,
    "h": 0.083984375
   }
  ],
  "sigLayer": "ear_layer.png",
  "blinkAligned": true,
  "hasMouth": true
 },
 "juanjuan": {
  "seed": 11,
  "kind": "final7",
  "canvas": [
   1408,
   1760
  ],
  "eyes": [
   {
    "cx": 0.3302556818181818,
    "cy": 0.5329545454545455,
    "w": 0.07315340909090909,
    "h": 0.07443181818181818
   },
   {
    "cx": 0.6747159090909091,
    "cy": 0.5329545454545455,
    "w": 0.06818181818181818,
    "h": 0.07102272727272728
   }
  ],
  "sigLayer": null,
  "blinkAligned": true,
  "hasMouth": true
 },
 "doudou": {
  "seed": 12,
  "kind": "final7",
  "canvas": [
   1408,
   1760
  ],
  "eyes": [
   {
    "cx": 0.328125,
    "cy": 0.4340909090909091,
    "w": 0.08948863636363637,
    "h": 0.08977272727272727
   },
   {
    "cx": 0.5894886363636364,
    "cy": 0.4431818181818182,
    "w": 0.11221590909090909,
    "h": 0.09204545454545454
   }
  ],
  "sigLayer": null,
  "blinkAligned": true,
  "hasMouth": true
 },
 "mitata": {
  "seed": 13,
  "kind": "final7",
  "canvas": [
   1408,
   1760
  ],
  "eyes": [
   {
    "cx": 0.32386363636363635,
    "cy": 0.5681818181818182,
    "w": 0.08806818181818182,
    "h": 0.06704545454545455
   },
   {
    "cx": 0.5809659090909091,
    "cy": 0.5761363636363637,
    "w": 0.10227272727272728,
    "h": 0.06818181818181818
   }
  ],
  "sigLayer": null,
  "blinkAligned": true,
  "hasMouth": true
 },
 "tuanjiu": {
  "seed": 14,
  "kind": "final7",
  "canvas": [
   1408,
   1760
  ],
  "eyes": [
   {
    "cx": 0.3664772727272727,
    "cy": 0.5056818181818182,
    "w": 0.11079545454545454,
    "h": 0.12272727272727273
   },
   {
    "cx": 0.6321022727272727,
    "cy": 0.5068181818181818,
    "w": 0.10511363636363637,
    "h": 0.1215909090909091
   }
  ],
  "sigLayer": null,
  "blinkAligned": true,
  "hasMouth": false
 },
 "mianmian": {
  "seed": 15,
  "kind": "final7",
  "canvas": [
   1408,
   1760
  ],
  "eyes": [
   {
    "cx": 0.40767045454545453,
    "cy": 0.49204545454545456,
    "w": 0.06676136363636363,
    "h": 0.06931818181818182
   },
   {
    "cx": 0.5852272727272727,
    "cy": 0.49318181818181817,
    "w": 0.06392045454545454,
    "h": 0.06818181818181818
   }
  ],
  "sigLayer": null,
  "blinkAligned": true,
  "hasMouth": true
 },
 "wenwen": {
  "seed": 16,
  "kind": "final7",
  "canvas": [
   1408,
   1760
  ],
  "eyes": [
   {
    "cx": 0.20738636363636365,
    "cy": 0.5306818181818181,
    "w": 0.07386363636363637,
    "h": 0.11818181818181818
   },
   {
    "cx": 0.44176136363636365,
    "cy": 0.5522727272727272,
    "w": 0.09517045454545454,
    "h": 0.12045454545454545
   }
  ],
  "sigLayer": null,
  "blinkAligned": true,
  "hasMouth": true
 },
 "pengpeng": {
  "seed": 17,
  "kind": "final7",
  "canvas": [
   1408,
   1760
  ],
  "eyes": [
   {
    "cx": 0.3693181818181818,
    "cy": 0.6102272727272727,
    "w": 0.078125,
    "h": 0.09204545454545454
   },
   {
    "cx": 0.5809659090909091,
    "cy": 0.6113636363636363,
    "w": 0.08806818181818182,
    "h": 0.09318181818181819
   }
  ],
  "sigLayer": null,
  "blinkAligned": true,
  "hasMouth": true
 },
 "jiutuan": {
  "seed": 21,
  "kind": "species",
  "canvas": [
   512,
   512
  ],
  "eyes": [
   {
    "cx": 0.341796875,
    "cy": 0.517578125,
    "w": 0.078125,
    "h": 0.08203125
   },
   {
    "cx": 0.658203125,
    "cy": 0.517578125,
    "w": 0.078125,
    "h": 0.08203125
   }
  ],
  "sigLayer": "pinch_layer.png",
  "blinkAligned": true,
  "hasMouth": true
 }
}
  const api = { CONFIG, get: id => CONFIG[id] }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else globalThis.DailyAvatar = { ...(globalThis.DailyAvatar || {}), livelyConfig: api }
})()
