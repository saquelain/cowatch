import bpy,numpy as np,time
H='/home/user/cowatch/games/hold-still/mixamo/'; Q='/tmp/claude-0/s/218940978444/scratchpad/prevgame/games/hold-still/mixamo/new/'
L=dict(Injured=H+'Injured Walk.fbx',Stumble=H+'Stumbling.fbx',Walk=H+'Walking.fbx',Run=H+'Running.fbx',Fast=H+'Fast Run (1).fbx',Melee=H+'Standing Melee Attack Downward.fbx',KO=Q+'Knocked Out.fbx',Up=Q+'Getting Up.fbx',Dizzy=Q+'Dizzy Idle.fbx',Over=H+'Jump Over.fbx',Crawl=H+'Crawling.fbx',Flex=H+'Mutant Flexing Muscles.fbx',Push=H+'Pushing.fbx',Terr=H+'Terrified.fbx',Yell=Q+'Yelling.fbx')
for k,f in L.items():
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=f); a=next(o for o in bpy.data.objects if o.type=='ARMATURE'); sc=bpy.context.scene; ac=a.animation_data.action; f0,f1=[int(round(x)) for x in ac.frame_range]; N=[b.name for b in a.data.bones]; R=np.array([np.array(a.matrix_world@b.matrix_local) for b in a.data.bones]); A=[]
    for q in range(f0,f1+1): sc.frame_set(q); A.append([np.array(a.matrix_world@a.pose.bones[n].matrix) for n in N])
    par=[a.data.bones[n].parent.name if a.data.bones[n].parent else '' for n in N]; np.savez('clips/'+k+'.npz',names=N,parent=par,rest=R,anim=np.array(A,np.float32),fps=sc.render.fps); print(k,f1-f0+1,sc.render.fps,len(N),N[0],flush=True)
