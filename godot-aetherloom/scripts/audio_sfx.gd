class_name AudioSFX
extends Node

const SAMPLE_RATE := 22050
var _streams: Dictionary = {}
var _players: Array[AudioStreamPlayer] = []
var _idx := 0
var muted := false

func _ready() -> void:
	for i in range(8):
		var p := AudioStreamPlayer.new()
		p.volume_db = -8.0
		add_child(p)
		_players.append(p)
	_bake_all()

func _make_wav(samples: PackedFloat32Array) -> AudioStreamWAV:
	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = SAMPLE_RATE
	wav.stereo = false
	var bytes := PackedByteArray()
	bytes.resize(samples.size() * 2)
	for i in range(samples.size()):
		var v := int(clampf(samples[i], -1.0, 1.0) * 32767.0)
		bytes.encode_s16(i * 2, v)
	wav.data = bytes
	return wav

func _bake_tone(dur: float, f0: float, f1: float, noise_mix: float = 0.0, wave: String = "sin") -> AudioStreamWAV:
	var n := int(dur * float(SAMPLE_RATE))
	var buf := PackedFloat32Array()
	buf.resize(n)
	var phase := 0.0
	for i in range(n):
		var t := float(i) / float(maxi(1, n))
		var freq := lerpf(f0, f1, t)
		phase += TAU * freq / float(SAMPLE_RATE)
		var env := pow(1.0 - t, 1.8) * minf(1.0, t * 28.0)
		var sig := sin(phase)
		if wave == "tri":
			sig = asin(sin(phase)) * (2.0 / PI)
		elif wave == "sqr":
			sig = 1.0 if sin(phase) >= 0.0 else -1.0
		var nz := randf_range(-1.0, 1.0)
		buf[i] = (sig * (1.0 - noise_mix) + nz * noise_mix) * env * 0.55
	return _make_wav(buf)

func _bake_chime(notes: Array, step_dur: float) -> AudioStreamWAV:
	var total := int(step_dur * float(notes.size()) * float(SAMPLE_RATE))
	var buf := PackedFloat32Array()
	buf.resize(total)
	var step_n := int(step_dur * float(SAMPLE_RATE))
	for k in range(notes.size()):
		var freq: float = notes[k]
		for j in range(step_n):
			var idx := k * step_n + j
			if idx >= total:
				break
			var t := float(j) / float(maxi(1, step_n))
			var env := pow(1.0 - t, 1.4) * minf(1.0, t * 20.0)
			buf[idx] = sin(TAU * freq * float(j) / float(SAMPLE_RATE)) * env * 0.45
	return _make_wav(buf)

func _bake_all() -> void:
	_streams["slash"] = _bake_tone(0.14, 520.0, 140.0, 0.42, "tri")
	_streams["chop"] = _bake_tone(0.11, 210.0, 72.0, 0.35, "tri")
	_streams["tree_fall"] = _bake_tone(0.42, 130.0, 42.0, 0.62, "sin")
	_streams["mine"] = _bake_tone(0.13, 980.0, 390.0, 0.25, "tri")
	_streams["pickup"] = _bake_chime([587.3, 880.0], 0.065)
	_streams["craft"] = _bake_chime([440.0, 554.4, 659.3], 0.075)
	_streams["eat"] = _bake_chime([320.0, 410.0], 0.07)
	_streams["hurt"] = _bake_tone(0.18, 170.0, 68.0, 0.30, "sqr")
	_streams["dodge"] = _bake_tone(0.13, 340.0, 180.0, 0.55, "sin")
	_streams["build"] = _bake_tone(0.10, 260.0, 150.0, 0.20, "tri")
	_streams["step"] = _bake_tone(0.05, 110.0, 70.0, 0.65, "sin")
	_streams["boss_roar"] = _bake_tone(0.55, 160.0, 55.0, 0.35, "sqr")
	_streams["level_up"] = _bake_chime([523.3, 659.3, 784.0, 1046.5], 0.09)

func play(sfx_name: String, vol_offset: float = 0.0, pitch_jitter: float = 0.08) -> void:
	if muted or not _streams.has(sfx_name):
		return
	var p := _players[_idx]
	_idx = (_idx + 1) % _players.size()
	p.stream = _streams[sfx_name]
	p.volume_db = -8.0 + vol_offset
	p.pitch_scale = 1.0 + randf_range(-pitch_jitter, pitch_jitter)
	p.play()
