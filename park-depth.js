// CameraFrame can request depth in a separate pass or as a second colour
// attachment. Without it, ambient occlusion shades a visitor with the surface
// behind them. For the perspective camera clip W equals positive view depth.
export const depthIncludes=`
#ifdef PREPASS_PASS
    #include "floatAsUintPS"
#else
    #include "sceneTexturesPS"
#endif
`;
export const depthOutput=`
#ifdef PREPASS_PASS
    gl_FragColor=float2vec4(1.0/gl_FragCoord.w);
    return;
#else
    writeSceneTextureDepth(1.0/gl_FragCoord.w,1.0);
#endif
`;
