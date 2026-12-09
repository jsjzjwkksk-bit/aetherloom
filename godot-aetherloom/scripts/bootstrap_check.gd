extends Node2D

func _ready() -> void:
	var ver := Engine.get_version_info()
	print("AETHERLOOM_GODOT_READY=%s" % ver.get("string", "unknown"))
	print("CAMERA_PERSPECTIVE=TOP_DOWN_2_5D_ORTHOGRAPHIC")
	if DisplayServer.get_name() == "headless":
		get_tree().quit(0)
