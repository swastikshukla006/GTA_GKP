import ctypes as C, json, sys, os
os.environ['EGL_PLATFORM']='surfaceless'
egl=C.CDLL('libEGL.so.1');gl=C.CDLL('libGLESv2.so.2')
i=C.c_int;u=C.c_uint;p=C.c_void_p
def f(lib,name,ret,args):
  v=getattr(lib,name);v.restype=ret;v.argtypes=args;return v
get=f(egl,'eglGetDisplay',p,[p]);init=f(egl,'eglInitialize',u,[p,C.POINTER(i),C.POINTER(i)])
display=get(None);major=i();minor=i();assert init(display,C.byref(major),C.byref(minor))
assert f(egl,'eglBindAPI',u,[u])(0x30A0)
attrs=(i*9)(0x3033,1,0x3040,4,0x3024,8,0x3023,8,0x3038)
cfg=p();count=i();assert f(egl,'eglChooseConfig',u,[p,C.POINTER(i),C.POINTER(p),i,C.POINTER(i)])(display,attrs,C.byref(cfg),1,C.byref(count)) and count.value
surface=f(egl,'eglCreatePbufferSurface',p,[p,p,C.POINTER(i)])(display,cfg,(i*5)(0x3057,64,0x3056,64,0x3038))
ctx=f(egl,'eglCreateContext',p,[p,p,p,C.POINTER(i)])(display,cfg,None,(i*3)(0x3098,2,0x3038));assert ctx and surface
assert f(egl,'eglMakeCurrent',u,[p,p,p,p])(display,surface,surface,ctx)
getstr=f(gl,'glGetString',C.c_char_p,[u]);print('Renderer:',getstr(0x1F01).decode())
create=f(gl,'glCreateShader',u,[u]);source=f(gl,'glShaderSource',None,[u,i,C.POINTER(C.c_char_p),C.POINTER(i)]);compile_=f(gl,'glCompileShader',None,[u]);query=f(gl,'glGetShaderiv',None,[u,u,C.POINTER(i)]);log=f(gl,'glGetShaderInfoLog',None,[u,i,C.POINTER(i),C.c_char_p])
def shader(typ,string):
  s=create(typ);src=C.c_char_p(string.encode());source(s,1,C.byref(src),None);compile_(s);ok=i();query(s,0x8B81,C.byref(ok))
  if not ok.value:
    n=i();query(s,0x8B84,C.byref(n));buf=C.create_string_buffer(max(1,n.value));log(s,n,None,buf);raise Exception(buf.value.decode())
  return s
for name,vs,fs in json.load(sys.stdin):
  v=shader(0x8B31,vs);s=shader(0x8B30,fs);pr=f(gl,'glCreateProgram',u,[])();attach=f(gl,'glAttachShader',None,[u,u]);attach(pr,v);attach(pr,s);f(gl,'glLinkProgram',None,[u])(pr);ok=i();f(gl,'glGetProgramiv',None,[u,u,C.POINTER(i)])(pr,0x8B82,C.byref(ok))
  if not ok.value:
    buf=C.create_string_buffer(8192);f(gl,'glGetProgramInfoLog',None,[u,i,C.POINTER(i),C.c_char_p])(pr,8192,None,buf);raise Exception(name+': '+buf.value.decode())
  print('Compiled and linked:',name)
