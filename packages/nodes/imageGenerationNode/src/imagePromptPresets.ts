import { panoramaPromptPresets, readPanoramaPromptInstruction } from "@toonflow/node-image/panoramaPrompt";
import { commonGenerationPresetGroup, commonGenerationPresets, defineGenerationPresets, readGenerationPresetInstruction } from "@toonflow/node-shared/generationPresets";
import { IconBooks, IconMovie, IconLayoutGrid, IconClockPlus, IconClockMinus, IconUserCircle, IconPhotoEdit, IconCamera, IconUserScan, IconFaceId, IconUser, IconStack2, IconPackage, IconPanoramaHorizontal } from "@tabler/icons-vue";

export const imagePromptPresetColumns = [["分镜叙事", "质感调节"], ["空间与机位", "设定图"]] as const;

export const imagePromptPresets = [
  ...panoramaPromptPresets.map(preset => ({ ...preset, group: "空间与机位", icon: IconPanoramaHorizontal })),
  ...commonGenerationPresets,
  ...defineGenerationPresets([
    {
      id: "blockingStoryboard",
      group: "分镜叙事",
      icon: IconBooks,
      label: "调度故事板",
      description: "参考图 → 六格走位、视线和场景调度",
      prompt: "用参考图中的角色和场景制作一张两行三列的调度故事板，按从左到右、从上到下的顺序阅读。先用全景交代人物和地点，再用中近景呈现走位、视线与动作衔接。保持角色、服装和道具一致，人物的行进方向和相对位置在各格之间连续。用画面交代调度，版面只保留六格镜头。",
    },
    {
      id: "storyboard",
      group: "分镜叙事",
      icon: IconMovie,
      label: "故事板",
      description: "参考图和事件描述 → 有起因和结果的六格故事",
      prompt: "根据参考图片和补充描述，生成一张两行三列的六格故事板。按从左到右、从上到下的顺序，依次呈现环境建立、人物状态、事件触发、行动发展、关键反应和收束镜头，形成完整且自然的短场景。保持角色身份、外貌、服装、场景、道具和视觉风格一致，合理变化景别与构图；不用文字代替叙事，不添加对白、字幕或水印。",
    },
    {
      id: "continuousStoryboard25",
      group: "分镜叙事",
      icon: IconMovie,
      label: "25宫格连贯分镜",
      description: "参考图和事件描述 → 五行五列的镜头草稿",
      prompt: "生成一张五行五列的分镜草稿，每格等大且分隔清晰。沿用参考图的角色、场景和道具，按从左到右、从上到下的顺序展开同一事件。用简洁的轮廓和姿态突出每格的主要动作，按起因、发展、转折和收束组织画面。版面只保留分镜画格。",
    },
    {
      id: "storyProgression4",
      group: "分镜叙事",
      icon: IconLayoutGrid,
      label: "剧情推演四宫格",
      description: "参考图 → 从当前画面向后推进四格",
      prompt: "根据参考图片和补充描述，生成一张两行两列的四宫格剧情推演图。第一格承接当前画面的状态，第二格展示随后发生的动作，第三格展示事件带来的变化或反应，第四格自然收束。按从左到右、从上到下阅读，保持同一人物、服装、环境、道具和画风一致，动作与空间关系连贯，不突然引入无关角色或场景，不添加文字、编号或水印。",
    },
    {
      id: "frameAfter3Seconds",
      group: "分镜叙事",
      icon: IconClockPlus,
      label: "画面推演 · 3秒后",
      description: "推演当前画面三秒后的状态",
      prompt: "将参考图片视为当前时刻，结合补充描述，推演同一场景约3秒后的一个合理瞬间，输出单张画面。延续人物当前的动作趋势、表情和视线，以及可见物体的运动方向，变化幅度符合3秒的时间跨度。保持人物身份、服装、道具、场景、镜头位置、光线和视觉风格一致，不凭空增加无关元素，不输出拼图、对比图、文字或水印。",
    },
    {
      id: "frameBefore5Seconds",
      group: "分镜叙事",
      icon: IconClockMinus,
      label: "画面推演 · 5秒前",
      description: "回推当前画面五秒前的状态",
      prompt: "将参考图片视为当前时刻，结合补充描述，回推同一场景约5秒前的一个合理瞬间，输出单张画面。依据人物姿态、动作方向、物体位置和环境线索，构造能够自然发展到参考画面的前置动作，避免无依据的大幅剧情变化。保持人物身份、服装、道具、场景、镜头位置、光线和视觉风格一致，不输出拼图、对比图、文字或水印。",
    },
    {
      id: "portraitTexture",
      group: "质感调节",
      icon: IconUserCircle,
      label: "人像质感调节",
      description: "改善肤质、发丝与服装细节",
      prompt: "在保留参考图片构图和人物身份的基础上，改善人像的自然质感。保持五官比例、年龄特征、表情、姿态、服装与背景不变，细化真实皮肤纹理、细微毛孔、发丝层次和衣料质感，让面部明暗与环境光协调。避免过度磨皮、塑料皮肤、锐化光晕、夸张美颜以及擅自改变脸型和身材；保留原图的摄影或绘画风格，不添加文字或水印。",
    },
    {
      id: "cinematicLighting",
      group: "质感调节",
      icon: IconPhotoEdit,
      label: "电影级光影校正",
      description: "优化光线层次与整体色彩",
      prompt: "沿用参考图的光源方向，压低过亮的高光，提起阴影中的细节，让明暗过渡自然。保持人物肤色、物体固有色和材质，保留原有主体、构图、姿态与场景。输出一张校正后的画面。",
    },
    {
      id: "multiCamera9",
      group: "空间与机位",
      icon: IconCamera,
      label: "多机位九宫格",
      description: "参考图 → 推演同一瞬间的九个视角",
      prompt: "根据参考图片重建同一场景，输出一张三行三列的多机位九宫格图。九格依次采用正面、左前方、右前方、左侧、右侧、后方、低机位、高机位和局部特写，保持人物动作处于同一时刻。所有视角中的人物身份、服装、道具、材质、光线与空间关系一致，合理补全不可见区域，避免镜像替代机位变化。每格尺寸一致、构图清晰，不添加机位标注、文字或水印。",
    },
    {
      id: "characterThreeViews",
      group: "设定图",
      icon: IconUserScan,
      label: "角色三视图",
      description: "真人角色定妆四视图，含正侧脸特写、正面服装和背面全身",
      prompt: `生成图中人物的真人形象设定四视图，灰色摄影棚背景，整体为专业真人角色定妆参考板，规整排版，干净简洁，不是海报，不是杂志大片，不要剧情动作，不要复杂场景。

整体版式严格分为上下两部分：上半部分占画面高度三分之一，下半部分占画面高度三分之二。
上方区域展示两张精细真人面部特写，左侧为正面面部特写，右侧为侧面面部特写。两张特写都以头部与肩颈为主，构图紧凑，清晰展示人物五官、骨骼结构、妆容、发型、头饰与神态。人物面部特征、发型、妆造、头部配饰必须与参考形象严格一致。皮肤质感真实自然，保留毛孔、细纹、绒毛、眉睫、碎发与皮肤受光后的细微起伏，不磨皮，不过度锐化，不做人像美容，呈现高解析真人摄影棚定妆照质感。

下方区域展示两张身体与服装参考图，左右排列。

左侧图片必须是放大后的正面服装展示图，人物采用标准 A-pose 站姿。
这一张图的重点不是完整全身入镜，而是“人物尺度明显放大”，让角色在画面中占据更大比例。
左侧图片必须使用更近距离的正面取景，人物从肩颈下方开始入画，到鞋子结束，头部因画面放大而被完整裁切到画面之外。
请注意，这张图不是普通远距离全身照，而是近距离放大的正面服装图：人物身体在画面中的占比要明显更大，上半身与下半身都要被放大展示，整体视觉效果像时装定妆板中的服装主体展示图。
人物双肩、双臂、双手、躯干、腰部、腿部、鞋子必须完整保留，画面边缘只允许裁掉头部，不能裁掉手、脚或身体主体。
左侧这张图必须比右侧背面图看起来更“近”、更“满”、更“放大”，让服装细节和身体比例更突出。
禁止把左侧图做成普通小比例全身图，禁止人物在左侧图中显得太小，禁止头部仍然留在画面内，禁止只裁掉半个头或留出下巴、嘴巴、鼻子、头发边缘。

右侧图片为背面全身图，标准 A-pose，完整展示从头部到鞋子的背面全身。人物背对镜头，完整保留背面头部、发型背部、服装背面结构、鞋子与整体轮廓，用于展示角色背面造型。右侧这张图为常规完整背面全身展示，人物比例正常，不需要像左图那样放大裁切。

下方两张图必须为同一个人物、同一套服装、同一组配饰、同一身体比例。整体保持超模感修长比例，但不要夸张变形。服装设计、布料层次、鞋子、穿搭风格、服装结构与配饰样式必须严格遵循原图。所有服装与配饰都要呈现真实物理材质质感，布料有自然褶皱、垂坠和厚薄变化，金属有真实反光，皮革、丝绸、纱质等材质表现真实自然。若原图服装为开叉长裙，则左侧正面放大图中人物可自然一条腿向前迈出半步，以展示开叉结构和露腿效果，但整体仍需保持定妆照式稳定姿态，不要做走秀动作。

光线只使用干净统一的摄影棚三点式打光：正左侧主光，正右侧辅助光，后右侧轮廓光。不要杂乱光效，不要彩色灯光，不要强氛围特效。背景为纯净灰色无缝影棚背景。

严格要求：
上方两张脸部特写占画面上三分之一。
下方两张身体图占画面下三分之二。
左下图必须是“放大后的正面服装展示图”，人物在画面中的占比明显更大，头部因近距离取景被完整裁切出画面。
右下图必须是完整背面全身图。
禁止左下图做成普通比例全身小图。
禁止左下图出现任何头部信息。
禁止左右服装不一致。
禁止人物比例漂移。
禁止 AI 油腻感、塑料皮肤感、过度美颜感、廉价 CG 感。`,
    },
    {
      id: "faceThreeViews",
      group: "设定图",
      icon: IconFaceId,
      label: "角色脸部三视图",
      description: "展示同一张脸的三个角度",
      prompt: "根据参考图片中的主要角色，生成一张脸部三视图设定图，从左到右展示正面、四分之三侧面和纯侧面头肩像。三个视角保持相同的脸部身份、骨相比例、眼睛、鼻子、嘴型、肤色、年龄、发型和表情，头部大小及眼睛高度尽量一致。采用统一的中性背景和柔和照明，保留原画风，不随角度改变人物长相，不添加文字或水印。",
    },
    {
      id: "characterDesign",
      group: "设定图",
      icon: IconUser,
      label: "角色设定图",
      description: "整理角色外形、表情与细节",
      prompt: "根据参考图片和补充描述，生成一张布局清晰的角色设定图。以主要角色的完整全身形象为视觉中心，周围安排同一角色的三个自然表情头部特写，以及服装、配饰或标志性道具的细节展示。各区域保持同一人物身份、外貌比例、服装设计、材质配色与视觉风格，采用干净的中性背景，避免内容重叠和无关装饰，不添加解释文字、编号或水印。",
    },
    {
      id: "sceneDesign",
      group: "设定图",
      icon: IconStack2,
      label: "场景设定图",
      description: "展示空间全貌与关键环境细节",
      prompt: "根据参考图片和补充描述，生成一张场景设定图。以能够说明空间结构的环境全景为主画面，辅以三个小幅细节视图，展示关键建筑或家具、材质细节与环境陈设。保持同一场景的空间布局、尺度、物件位置、材质、配色、光源和视觉风格一致，合理补全不可见区域，不擅自增加无关主体。版式清晰、区域不重叠，不添加标题、说明文字或水印。",
    },
    {
      id: "productDesign",
      group: "设定图",
      icon: IconPackage,
      label: "产品设定图",
      description: "呈现产品多视角与材质细节",
      prompt: "根据参考图片中的主要产品和补充描述，生成一张产品设定图。以产品四分之三视角为主画面，辅以正面、侧面、背面视图和一个关键结构或材质的近景。各视角保持同一产品的外形、尺寸比例、结构、配件、材质、配色及已有标识一致，不虚构额外功能或零件。采用干净的中性背景和统一的柔和照明，排版清晰，不新增宣传文案、尺寸标注或水印。",
    },
  ]),
];

export const visibleImagePromptPresets = imagePromptPresets.filter(preset =>
  preset.group !== commonGenerationPresetGroup && preset.id !== "panoramaCylinder");

export function readImagePresetPrompt(stores: unknown, id: string): string {
  const preset = imagePromptPresets.find(item => item.id === id);
  if (!preset) throw new Error("未知的内置提示词");
  if ("mode" in preset) return readPanoramaPromptInstruction(stores, preset.mode);
  return readGenerationPresetInstruction(stores, preset);
}
