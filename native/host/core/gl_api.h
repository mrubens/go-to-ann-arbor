// The OpenGL the WebGL 2 binding (webgl2_gl.c) is written against: OpenGL ES 3.0's functions, which a desktop OpenGL
// 3.3+/4.x context also has. The Mac host uses the system OpenGL 4.1 core.
#pragma once
#if defined(__APPLE__)
#  define GL_SILENCE_DEPRECATION 1
#  include <OpenGL/gl3.h>
#  include <OpenGL/gl3ext.h>
#  define GL_API_DESKTOP_CORE 1          // shaders arrive as "#version 300 es" and are given a desktop header
#  define GL_API_GLSL_VERSION "#version 410 core\n"
#else
#  include <GLES3/gl3.h>
#endif

// made current by the platform before any call; the size is the canvas's
int gl_platform_create(int width, int height);       // 1 when a context is current
void gl_platform_present(void);                      // show the default framebuffer (a window's swap; nothing when offscreen)
