---
id: SlJRzLpKT6t2AQtQTVF_s
title: "What a Web Application Engineer Learned from Building Games with AI"
slug: "what-web-engineer-learned-from-ai-game-development"
about: "I'm a web application engineer with almost no game development experience, and I built a poker game, REAL POKER, with AI. Here is what it taught me about technology choices, vocabulary, and domain knowledge, and how that applies to web development."
createdAt: "2026-12-24T20:56+09:00"
updatedAt: "2026-12-24T20:56+09:00"
tags: ["AI", "game-development"]
thumbnail:
  url: "https://images.ctfassets.net/in6v9lxmm5c8/54suCSIJtpaM8bnYykNwkA/272e6c909d8b7a2f4172cf38a47b20cb/hitsumabushi_24196-768x571.png"
  title: "ひつまぶしのイラスト"
audio: null
selfAssessment:
  quizzes:
    - question: "According to the article, why do you still need to know the characteristics of game development tech stacks and tools, even when you can develop a game while writing almost no code?"
      answers:
        - text: "Because a human must always rewrite AI-generated code by hand before it can run"
          correct: false
          explanation: "The article says development proceeded without reading through the source code in detail. It does not give rewriting code by hand as a reason."
        - text: "Because without knowing what each technology is good and bad at, you can only accept the setup the AI chose, and you cannot judge when to use code generation and when to use dedicated tools"
          correct: true
          explanation: "As the article explains, you cannot give AI appropriate direction unless you know the characteristics of Three.js, game engines, and native implementations, and when to generate shapes in code versus using Blender."
        - text: "Because Three.js cannot load 3D models at all, so you must always migrate to a game engine"
          correct: false
          explanation: "The article mentions loading models created in 3D modeling tools such as Blender. It does not say that Three.js is unable to load them."
        - text: "Because you cannot launch a game in the browser unless you have memorized the WebGL and WebGPU specifications"
          correct: false
          explanation: "The article says you need a map of the options, showing which technology suits which scale and style of expression, not a memorized specification."
published: true
---

I work as a web application engineer. I had almost no game development experience, but lately I kept hearing about people building games and 3D animations with GPT-6.3 Astra and Claude Opus 5.6, and I wanted to try making a game with AI myself.

One of the things I built is [REAL POKER](https://real-poker.azukiazusa.workers.dev/), a browser-based poker game where you turn over cards with your own hand and toss chips onto the table. I aimed to recreate the feel of handling cards and chips at a real table, while mixing in some ridiculous gimmicks to make it fun to play. I am also working on a prototype 3D remake of REAL POKER that loads models made in Blender to achieve a more realistic look.

!v(https://videos.ctfassets.net/in6v9lxmm5c8/4mY9MDguQa6QGgkqSoZSho/f80b4a996a37a64e21ab6495cfaf5db0/what-web-engineer-learned-from-ai-game-development-2.mp4 1080x1080)

Through this project, I became able to make working games while writing almost none of the code myself. At the same time, jumping into a field I had no experience in made it very clear which difficulties remain even in an age when AI can write code. In this article, I look back at what I learned from actually developing games with AI, and how it connected to my everyday web application development.

## You still need to know the technology, even if you barely look at the code

For this project, I left most of the implementation to AI and rarely read through the source code in detail. Even so, as development went on, I realized that this did not mean I could get by without knowing the technology itself.

When you ask AI to make a 3D game, you almost always end up with a browser game built on [Three.js](https://threejs.org/). It runs right away in the browser and is easy to check, but depending on the scale and visual style of the game you want to make, there are times when you should consider other options. Game development has a variety of tech stacks, each with its own strengths and weaknesses.

- 3D graphics for the browser, using libraries such as Three.js that run on top of WebGL or WebGPU
- Game engines such as Unity and Unreal Engine, which integrate physics, animation, and an editor environment
- Native implementations that use C++ and graphics APIs such as DirectX, Vulkan, and Metal directly instead of an existing engine (including custom engines)

If you don't know that these options exist and what characterizes them, all you can do is accept whatever technical setup the AI picks first. In web application terms, it is similar to being unable to give AI appropriate direction because you don't know whether a static site is enough for your requirements, or whether an SPA or SSR would be a better fit.

The same problem came up in how 3D assets are made. You can have AI assemble shape data (geometry) in Three.js code, or you can load models created in a 3D modeling tool such as [Blender](https://www.blender.org/). Generating shapes in code is faster for simple shapes and prototypes, while complex shapes such as human faces and hands are less likely to fall apart when made in a modeling tool. If you don't know this, you will keep generating shapes in code and keep wondering why the quality never improves.

Deciding which steps to leave to code and which to hand off to dedicated tools requires having a map of the technical landscape in your head.

:::info
As an aside, one thing I noticed after starting game development is how easily the performance of my own PC becomes the bottleneck. In my usual web application development, I rarely have to think about machine specs as long as the editor, browser, and development server run. But when I check scenes with heavy 3D rendering, or launch Blender or a game engine, GPU and memory constraints suddenly start to matter. No matter how quickly AI moves the implementation forward, the pace of trial and error drops when rendering and previews become slow on your machine. On the hardware side, too, I felt how different this was from my usual development.
:::

## You need to know the technical vocabulary to direct AI

An even bigger wall than choosing technology was my lack of vocabulary for giving feedback to the AI. I had never worked with 3D models before, and I hit this wall as soon as I started prototyping the realistic remake.

Below is a screen from the prototype that remakes REAL POKER in a realistic style. I went a step beyond the low-poly version and tried photorealistic character models and lighting.

![A screen from the prototype realistic remake of REAL POKER. 3D models of the dealer and the Madame sit across the table while the player's hand grabs a chip](https://images.ctfassets.net/in6v9lxmm5c8/2KJOnco3QwBLgtI3WCX0qF/1177a766529004d82cc69ce558f2bd3e/what-web-engineer-learned-from-ai-game-development-1.jpg)

Something about the characters' faces on screen feels off. I also struggled with arms and hands bending in impossible directions. But because I didn't know the terminology of 3D modeling and animation, I could only give the AI vague instructions such as "Doesn't this look kind of weird?" or "Make it more human."

You can't explain how to fix the problem unless you know where in the rig it comes from, such as the rotation axes of the bones that make up the skeleton or the limits on each joint's range of motion. The same goes for the uncanny faces. Unless you can break the problem down into how the faces of the mesh are connected (topology), the surface directions that determine how light hits them (normals), the look of the materials, or the lighting, you won't get any closer to the result you want no matter how many times you have the AI redo it.

:::tip
Even while writing this article, I kept asking question after question about terms that were new to me, like the ones in the paragraph above.
:::

Likewise, when loading a model as is makes rendering slow, you can't even ask the AI for an improvement unless you know optimization techniques for 3D models, such as reducing the polygon count or compressing textures.

In the end, rather than rewriting prompts ad hoc, I think the shorter path is to learn the principles of 3D animation from books and work through a full set of Blender tutorials, and that is what I plan to do next. Only once I have learned the basic concepts and terms by working with my own hands should I be able to turn my sense that something is off into concrete instructions.

In a [post on X](https://x.com/poteto/status/2128224903812006072) in December 2026, software engineer Lauren Tan (`@poteto`) also wrote, "learn new words. you can only ask for what you can imagine," and listed technical terms from a wide range of fields, from game development to UI/UX design and distributed systems.

![X post by Lauren Tan (@poteto). "learn new words. you can only ask for what you can imagine" is followed by a list of technical terms such as coyote time, hitstop, optimistic UI, and linearizability](https://images.ctfassets.net/in6v9lxmm5c8/2IcGqEJqu2kjtBDcXHyWIs/6bfd1322270f8bf2dbf400c4a9b2d14f/what-web-engineer-learned-from-ai-game-development-4.png)

## AI only made one part of development easier

Another thing I felt strongly after starting to make games with AI is that even when coding gets easier, the difficulties outside of coding remain exactly as they were.

Commercial game development involves many roles besides programmers.

- Game designers who design the rules and the experience
- Scenario writers who write the story and dialogue
- UI designers who refine usability and visibility
- Level designers who build the pacing and difficulty of each stage
- 3D modelers, sound creators, and marketing staff

With AI, you can quickly get to a program that technically works, such as Tetris or a simple soccer game. But there is a wide gap between something that works and something that is fun. Building an engaging story and world, or designing an experience people want to play again and again, doesn't come together just by handing it all to AI.

The UI and music I had AI generate tended to feel cheap, and they settled into something I felt I had seen somewhere before. Unless you put specific constraints and intentions into words, generative AI tends to drift toward the safe, common patterns in its training data. Without someone's quirks or some deliberate edge, I feel it is hard to make something people will go out of their way to play.

Text in particular never reached a level I could use as is. For REAL POKER, I had the AI write out every line of dialogue and description used in the game, then reviewed them one sentence at a time myself. The Japanese dialogue written by AI often read like an awkward literal translation (for example, rendering the poker term "board" as 場札, a word used in traditional Japanese card games, instead of ボード), or became wordy with information that didn't need to be there. I had to step in to get the mood and tempo of the writing right.

As I went through this trial and error, I was struck once again by the design philosophy that Nintendo's Shigeru Miyamoto has repeatedly talked about, in places such as [an interview with Famitsu](https://www.famitsu.com/news/202003/16194246.html) and [Iwata Asks: Super Mario Galaxy](https://www.nintendo.co.jp/wii/interview/rmgj/vol4/index2.html) (both in Japanese), of starting from how the controls feel and from the core of the play. I was equally impressed by the thinking about game creation explained on the YouTube channel [Masahiro Sakurai on Creating Games](https://www.youtube.com/@sora_sakurai_jp) (Japanese channel). In making REAL POKER, too, I kept experimenting with how the controls feel, down to whether players could remember particular key combinations.

## Without domain knowledge, you can't notice that something is off

I chose poker as the subject for this project because I like poker and play it regularly. What making it drove home for me is that without deep knowledge of the domain, you may not even notice when something the AI made is off.

For example, in standard casino practice, the dealer deals cards while holding the deck in one hand the whole time. In the first version I made, however, the deck was left sitting on the table. It is a detail you would overlook if you had never been at a real poker table, but to someone who actually plays, it feels very wrong.

The same is true of the player's experience. The fun of poker is not only in hand rankings and calculating odds. There are many different ways to put out chips or toss your cards to fold, and players enjoy mastering those small movements in themselves. To bring this context into the game correctly, I went through dealer training videos and reference materials together with the AI during development, working out the specifications while checking the finer points of these movements along with the rules.

AI can turn the general rules of poker into code. But the criteria for judging what feels good to poker lovers, and what feels off to them, have to be brought in by a human who understands and cares about the domain.

## How this connected to my everyday web application development

Looking back on these lessons, I found that most of what I noticed applies directly to my everyday web application development as well.

- Even if you leave the implementation to AI, you can't decide on a direction without knowing the tech stack options and their trade-offs
- Without knowing the terminology, you can't accurately tell AI what feels off to you
- Coding accounts for only part of the overall difficulty of development, and experience design, writing, and polishing the details are what determine the value
- Without knowledge of the target domain, you can't spot gaps in the specifications or unnatural behavior

In my usual web application development, the background knowledge and vocabulary I have built up over many years are already in my head, so I had become less aware of these underlying difficulties. By jumping into game development, a different field I knew nothing about, I experienced what it is like when my background knowledge doesn't apply, and the essence of development came into sharp relief. I think it is much like how learning a foreign language lets you look afresh at the grammar and structure of your native language, which you normally use without thinking.

Through this experience, I have come to think that engineering careers will split into two broad directions. One is to deepen your technical expertise further and solve hard problems in design, optimization, and architecture that AI struggles with. The other leans toward what is called a product engineer: talking more with customers and users, and defining what should be built based on domain knowledge and the context of the product. This is only my own view at this point, but whichever path you choose, you will need to move away from a role that merely transcribes specifications into code.

As AI models evolve, the range of expression an individual can reach alone will also become wider than it is now. Even so, I believe the difficulty of defining what counts as fun, or which problems to solve and how in order to deliver value to users, will not disappear no matter how smart the models become.

## Summary

- Even if you can make games while writing almost no code, you can't choose an appropriate design without knowing the available technologies, such as Three.js, Unity, and Blender, and what each is good and bad at
- To tell AI what feels off about a 3D model or how to optimize it, you need to know the principles and terminology of the field, and I believe learning the basics is ultimately the shorter path
- There is a wide gap between a game that technically works and a game that is fun. Raising the quality of UI, music, and writing that tend to drift toward safe patterns, and crafting the feel of the details, remain difficult in the age of AI
- Without knowledge of the target domain, such as how poker dealers move and how chips are handled, you can't notice when something the AI generated is off
- The importance of technology selection, vocabulary, experience design, and domain knowledge is shared with everyday web application development, and taking on a different field helped me see the essence of my main job anew

## References

- [Three.js](https://threejs.org/)
- [Blender](https://www.blender.org/)
- [X post by Lauren Tan (@poteto)](https://x.com/poteto/status/2128224903812006072)
- [Interview with Shigeru Miyamoto (March 2020) - Famitsu.com (in Japanese)](https://www.famitsu.com/news/202003/16194246.html)
- [Iwata Asks: Super Mario Galaxy (in Japanese)](https://www.nintendo.co.jp/wii/interview/rmgj/vol4/index2.html)
- [Masahiro Sakurai on Creating Games - YouTube (Japanese channel)](https://www.youtube.com/@sora_sakurai_jp)
