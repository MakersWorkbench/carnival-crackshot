"""Blender background build. Run from game/. Coordinates are in the goal's frame."""
import bpy
from math import sin, cos, pi
from mathutils import Vector
from pathlib import Path

bpy.ops.wm.read_factory_settings(use_empty=True)
root = Path(__file__).resolve().parents[1]
source = root.parent / "Assets" / "Booth" / "Soccer Punch"
source.mkdir(exist_ok=True)
navy, blue, gold, amber = "102340", "20bde1", "ffb51c", "dd6515"
skin, shade, hair, white = "bb6946", "86422f", "241821", "fff5df"
mat = bpy.data.materials.new("Athletic satin")
mat.use_nodes = True
nodes = mat.node_tree.nodes
color = nodes.new("ShaderNodeVertexColor")
color.layer_name = "Kit"
shader = nodes.get("Principled BSDF")
shader.inputs["Roughness"].default_value = .68
mat.node_tree.links.new(color.outputs[0], shader.inputs["Base Color"])

def xyz(p):
    return Vector((p[0], -p[2], p[1]))

def part(name, pivot):
    global obj, verts, faces, colors
    obj = bpy.data.objects.new(name, bpy.data.meshes.new(name))
    bpy.context.collection.objects.link(obj)
    obj.location = xyz(pivot)
    verts, faces, colors = [], [], []

def finish():
    mesh = obj.data
    mesh.from_pydata(verts, [], faces)
    mesh.materials.append(mat)
    attr = mesh.color_attributes.new(name="Kit", type="BYTE_COLOR", domain="POINT")
    for entry, col in zip(attr.data, colors):
        entry.color_srgb = [v/255 for v in bytes.fromhex(col)] + [1]
    for poly in mesh.polygons:
        poly.use_smooth = len(poly.vertices) == 4
    mesh.update()

def loft(col, rows, segments=20, axis=1):
    # Rings specify centre and two radii. The second radius is depth.
    base = len(verts)
    for x,y,z,r,d in rows:
        for i in range(segments):
            a = 2*pi*i/segments
            u, v = r*cos(a), d*sin(a)
            p = (x+u,y,z-v) if axis else (x,y+u,z+v)
            verts.append(xyz(p)-obj.location)
            colors.append(col)
    for j in range(len(rows)-1):
        for i in range(segments):
            a = base+j*segments+i
            b = base+j*segments+(i+1)%segments
            faces.append((a,b,b+segments,a+segments))
    faces.append(tuple(reversed(range(base,base+segments))))
    faces.append(tuple(range(len(verts)-segments,len(verts))))

def oval(col,x,y,z,w,h,d,n=14):
    loft(col, [(x,y+h*sin(a),z,w*cos(a),d*cos(a)) for a in
               [(i/8-.5)*3.12 for i in range(9)]], n)

def band(col,x,y,z,w,h,d):
    loft(col, [(x,y+i*h,z,w,d) for i in (-.5,.5)], 16)

part("Keeper jersey",(0,0,0))
loft(gold,[(0,y,z,w,d) for y,z,w,d in [
    (-.22,0,.23,.16),(-.15,0,.255,.17),(-.12,0,.24,.165),(-.07,.01,.25,.17),
    (.08,.025,.26,.175),(.24,.055,.32,.19),(.35,.06,.34,.17),(.42,.06,.27,.14),(.46,.06,.14,.11)]])
band(navy,0,-.18,0,.26,.085,.174)
band(skin,0,.48,.06,.108,.2,.108)
band(navy,0,.449,.06,.169,.048,.132)
band(blue,0,.435,.06,.187,.017,.135)
for s in [-1,1]:
    oval(navy,s*.291,.347,.05,.109,.105,.15)
    oval(blue,s*.305,.366,.091,.097,.067,.119)
    for i in range(3):
        oval(amber,s*(.1+i*.048),.055,.181-i*.008,.012,.126,.01)
oval(navy,.167,.268,.217,.056,.064,.018)
oval(blue,.167,.27,.231,.042,.047,.01)
oval(white,.167,.286,.24,.029,.008,.005)
loft(navy,[(-.012,.018,.201,.085,.009),(-.012,.054,.21,.085,.009)])
loft(navy,[(0,.04,.209,.032,.012),(0,.275,.248,.032,.012)])
loft(navy,[(-.08,.21,.238,.018,.01),(-.014,.275,.247,.028,.01)])
finish()

part("Keeper head",(0,.48,.06))
loft(skin,[(0,y,z,w,d) for y,z,w,d in [
    (.492,.151,.069,.072),(.53,.146,.12,.111),(.62,.124,.165,.151),
    (.71,.1,.178,.174),(.8,.091,.169,.168),(.91,.074,.125,.128),(.943,.07,.04,.055)]],28)
for s in [-1,1]:
    oval(skin,s*.172,.664,.094,.04,.059,.036)
    oval(shade,s*.187,.661,.119,.018,.035,.015)
    oval(white,s*.07,.699,.26,.041,.021,.012)
    oval(hair,s*.066,.7,.271,.016,.019,.007)
    oval(white,s*.063,.707,.278,.005,.005,.003)
    loft(hair,sorted([(s*.022,.732,.276,.013,.009),(s*.091,.754,.251,.016,.008),
                      (s*.13,.749,.22,.009,.007)]),10,0)
    oval(hair,s*.153,.773,.113,.032,.082,.076)
oval(skin,0,.651,.274,.033,.059,.037)
oval(shade,0,.617,.279,.037,.013,.02)
oval(hair,0,.572,.249,.062,.013,.012)
oval(white,0,.574,.258,.045,.006,.005)
oval(hair,0,.832,.066,.188,.142,.198,24)
for i in range(8):
    x=(i-3.5)*.041
    oval(hair,x,.883+x*.25,.20-3*x*x,.059,.084,.09)
band(navy,0,.811,.088,.192,.047,.202)
band(blue,0,.809,.088,.194,.024,.203)
finish()

for s,name in [(-1,"L"),(1,"R")]:
    part("Keeper arm "+name,(s*.29,.34,.05))
    def sleeve(col, rows):
        loft(col,sorted([(s*x,y,z,r,d) for x,y,z,r,d in rows]),16,0)
    sleeve(gold,[(.25,.34,.05,.09,.1),(.355,.332,.05,.12,.127),(.49,.299,.064,.108,.111),
                 (.604,.27,.076,.09,.096),(.664,.273,.086,.1,.095),(.77,.31,.125,.096,.094),(.916,.366,.162,.068,.068)])
    for x,y,z,r,col in [(.416,.32,.059,.121,navy),(.46,.306,.063,.117,blue),
                        (.62,.272,.08,.102,navy),(.87,.35,.151,.086,blue),(.918,.37,.17,.09,navy)]:
        sleeve(col,[(x-.022,y-.006,z,r,r),(x+.022,y+.006,z,r,r)])
    oval(white,s*1.01,.401,.195,.122,.106,.068)
    oval(navy,s*.966,.39,.15,.062,.105,.037)
    oval(white,s*1.004,.304,.236,.083,.036,.035)
    for i in range(4):
        y=.344+i*.044
        end=[1.172,1.198,1.187,1.157][i]
        sleeve(white,[(1.05,y,.204,.027,.04),(end-.015,y+.037,.218,.023,.031),(end,y+.035,.222,.012,.019)])
        oval(blue,s*(end-.018),y+.036,.191,.024,.019,.01)
    finish()
    part("Keeper leg "+name,(s*.15,-.19,0))
    def leg(col, rows):
        loft(col,[(s*x,y,z,r,d) for x,y,z,r,d in rows])
    leg(navy,[(.226,-.551,.081,.139,.153),(.204,-.41,.05,.136,.154),(.14,-.225,0,.146,.163),(.126,-.182,0,.131,.155)])
    band(blue,s*.223,-.529,.081,.142,.032,.155)
    leg(skin,[(.268,-.754,.093,.085,.09),(.254,-.669,.132,.103,.113),(.207,-.485,.056,.113,.12)])
    leg(navy,[(.346,-1.123,-.041,.062,.07),(.315,-.952,.005,.078,.087),
              (.292,-.827,.04,.095,.103),(.268,-.713,.1,.092,.093)])
    for y,col in [(-.76,gold),(-.806,blue)]:
        band(col,s*.282,y,.077+(y+.76)*.8,.1,.028,.108)
    oval(hair,s*.355,-1.133,.051,.105,.098,.214)
    oval(blue,s*.355,-1.192,.053,.107,.044,.217)
    for i in range(3):
        oval(white,s*.355,-1.052-i*.012,.083+i*.032,.059,.01,.013)
    finish()
bpy.ops.wm.save_as_mainfile(filepath=str(source/"Midway Athletic.blend"))
bpy.ops.export_scene.gltf(filepath=str(root/"models/keeper.glb"),export_format="GLB",export_yup=True)
