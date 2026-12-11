import json, sys, os
sys.argv=[sys.argv[0]]
exec(open(os.path.join(os.path.dirname(__file__),'fetch.py')).read().split("R = '")[0])
q='''way["railway"~"^(rail|light_rail|platform)$"](BBOX)->.r;(node(around.r:150)["name"]["shop"];node(around.r:150)["name"]["amenity"];node(around.r:150)["name"]["tourism"];node(around.r:150)["name"]["office"];node(around.r:150)["name"]["leisure"];);out body;'''
fetch('pois', q)
