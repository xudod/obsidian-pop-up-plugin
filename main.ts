import { Plugin, MarkdownPostProcessorContext, TFile } from 'obsidian';

interface WindowConfig {
    title?: string;
    width?: string;
    height?: string;
    top?: string;
    left?: string;
    bottom?: string;
    right?: string;
    animation?: string;          // 动画名称（支持预设和自定义）
    animationDuration?: string;  // 动画时长
    origin?: string;
    type?: string;               // 保留兼容性
    bgImage?: string;
    sound?: string;
    soundVolume?: string;
    bgColor?: string;
    bgOpacity?: string;
    borderRadius?: string;
    shadow?: string;
    zIndex?: string;
    autoClose?: string;
    closeOnClickOutside?: string;
    draggable?: string;
    resizable?: string;
    showCloseButton?: string;
    video?: string;
    videoAutoPlay?: string;
    videoLoop?: string;
    bgImageFit?: string;
    mediaWidth?: string;
    mediaHeight?: string;
    hideTitleBar?: string;
    
    // 内容文字样式参数
    textColor?: string;
    fontSize?: string;
    fontFamily?: string;
    fontWeight?: string;
    textAlign?: string;
    textVerticalAlign?: string;
    textPadding?: string;
    lineHeight?: string;
    textShadow?: string;
    
    // 标题栏文字样式参数
    titleColor?: string;
    titleFontSize?: string;
    titleFontFamily?: string;
    titleFontWeight?: string;
    titleTextShadow?: string;
    titleBgColor?: string;
    titleBarHeight?: string;
    titleAlign?: string;
    
    content: string;
}

// 预设动画效果
const PRESET_ANIMATIONS = {
    // 滑入类
    'fade-in': {
        name: '淡入',
        start: { opacity: 0, transform: 'scale(0.95)' },
        end: { opacity: 1, transform: 'scale(1)' }
    },
    'slide-in-left': {
        name: '从左滑入',
        start: { opacity: 0, transform: 'translateX(-100px)' },
        end: { opacity: 1, transform: 'translateX(0)' }
    },
    'slide-in-right': {
        name: '从右滑入',
        start: { opacity: 0, transform: 'translateX(100px)' },
        end: { opacity: 1, transform: 'translateX(0)' }
    },
    'slide-in-top': {
        name: '从上滑入',
        start: { opacity: 0, transform: 'translateY(-100px)' },
        end: { opacity: 1, transform: 'translateY(0)' }
    },
    'slide-in-bottom': {
        name: '从下滑入',
        start: { opacity: 0, transform: 'translateY(100px)' },
        end: { opacity: 1, transform: 'translateY(0)' }
    },
    
    // 缩放类
    'zoom-in': {
        name: '缩放进入',
        start: { opacity: 0, transform: 'scale(0.5)' },
        end: { opacity: 1, transform: 'scale(1)' }
    },
    'zoom-in-out': {
        name: '弹性缩放',
        start: { opacity: 0, transform: 'scale(0.3)' },
        end: { opacity: 1, transform: 'scale(1)' },
        easing: 'cubic-bezier(0.68, -0.55, 0.265, 1.55)'
    },
    
    // 旋转类
    'rotate-in': {
        name: '旋转进入',
        start: { opacity: 0, transform: 'rotate(-10deg) scale(0.8)' },
        end: { opacity: 1, transform: 'rotate(0) scale(1)' }
    },
    'flip-in': {
        name: '翻转进入',
        start: { opacity: 0, transform: 'rotateY(90deg)' },
        end: { opacity: 1, transform: 'rotateY(0)' }
    },
    
    // 弹跳类
    'bounce-in': {
        name: '弹跳进入',
        start: { opacity: 0, transform: 'scale(0.3)' },
        end: { opacity: 1, transform: 'scale(1)' },
        easing: 'cubic-bezier(0.68, -0.55, 0.265, 1.55)'
    },
    'bounce-in-left': {
        name: '从左弹入',
        start: { opacity: 0, transform: 'translateX(-200px) scale(0.5)' },
        end: { opacity: 1, transform: 'translateX(0) scale(1)' },
        easing: 'cubic-bezier(0.68, -0.55, 0.265, 1.55)'
    },
    
    // 特殊效果
    'glow-in': {
        name: '光晕进入',
        start: { opacity: 0, filter: 'blur(10px)', transform: 'scale(0.9)' },
        end: { opacity: 1, filter: 'blur(0)', transform: 'scale(1)' }
    },
    'drop-in': {
        name: '掉落进入',
        start: { opacity: 0, transform: 'translateY(-200px) rotate(-10deg)' },
        end: { opacity: 1, transform: 'translateY(0) rotate(0)' },
        easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)'
    },
    'swing-in': {
        name: '摆动进入',
        start: { opacity: 0, transform: 'rotate(-15deg) scale(0.8)' },
        end: { opacity: 1, transform: 'rotate(0) scale(1)' },
        easing: 'cubic-bezier(0.68, -0.55, 0.265, 1.55)'
    }
};

// 预设动画列表（用于文档说明）
const PRESET_ANIMATION_LIST = Object.entries(PRESET_ANIMATIONS).map(([key, value]) => ({
    key: key,
    name: value.name,
    description: `${value.name}动画效果`
}));

function parseConfig(source: string): WindowConfig {
    const lines = source.split('\n');
    const config: any = { content: '' };
    let contentMode = false;

    lines.forEach(line => {
        if (line.trim() === '---') {
            contentMode = true;
            return;
        }
        if (contentMode) {
            config.content += line + '\n';
        } else {
            const colonIndex = line.indexOf(':');
            if (colonIndex !== -1) {
                const key = line.substring(0, colonIndex).trim();
                const value = line.substring(colonIndex + 1).trim();
                config[key] = value;
            }
        }
    });
    config.content = config.content.trim();
    return config as WindowConfig;
}

export default class PopupPlugin extends Plugin {
    private activePopups: Set<HTMLElement> = new Set();
    private animationStyles: Map<string, HTMLStyleElement> = new Map();

    async onload() {
        this.registerMarkdownCodeBlockProcessor("callout-window", (source, el, ctx) => {
            const config = parseConfig(source);
            el.empty();

            const buttonText = config.title || '点击展开';
            const btn = el.createEl('button', { 
                text: buttonText, 
                cls: 'popup-trigger-btn' 
            });
            
            btn.onclick = (e) => {
                e.stopPropagation();
                this.createFloatingWindow(config, ctx);
            };
        });

        this.registerDomEvent(document, 'click', (e) => {
            if (e.target instanceof HTMLElement && e.target.closest('.custom-popup')) {
                return;
            }
            this.activePopups.forEach(popup => {
                if (popup.getAttribute('data-close-on-click') === 'true') {
                    this.closePopup(popup);
                }
            });
        });

        this.registerDomEvent(document, 'keydown', (e) => {
            if (e.key === 'Escape') {
                this.activePopups.forEach(popup => {
                    this.closePopup(popup);
                });
            }
        });
    }

    // private closePopup(popup: HTMLElement) {
    //     if (popup.hasAttribute('data-closing')) return;
    //     popup.setAttribute('data-closing', 'true');
        
    //     const styleId = popup.getAttribute('data-animation-style');
    //     if (styleId) {
    //         const style = document.getElementById(styleId);
    //         if (style) style.remove();
    //         this.animationStyles.delete(styleId);
    //     }
        
    //     popup.style.transition = 'opacity 0.15s ease-out';
    //     popup.style.opacity = '0';
        
    //     setTimeout(() => {
    //         if (popup.parentElement) {
    //             popup.remove();
    //             this.activePopups.delete(popup);
    //         }
    //     }, 150);
    // }

    private closePopup(popup: HTMLElement) {
        if (popup.hasAttribute('data-closing')) return;
        popup.setAttribute('data-closing', 'true');

        // 清理动态注入的动画样式
        const styleId = popup.id; // 假设我们在 applyEntryAnimation 中使用了 popup.id 作为 key
        if (this.animationStyles.has(styleId)) {
            const style = this.animationStyles.get(styleId);
            if (style && style.parentElement) {
                style.remove();
            }
            this.animationStyles.delete(styleId);
        }

        // ... 原有的移除逻辑
        popup.style.transition = 'opacity 0.15s ease-out';
        popup.style.opacity = '0';
        setTimeout(() => {
            if (popup.parentElement) {
                popup.remove();
                this.activePopups.delete(popup);
            }
        }, 150);
    }

    async resolveResource(path: string): Promise<string> {
        if (!path) return '';
        
        if (path.startsWith('http')) return path;

        let cleanPath = path.replace(/\[\[/, '').replace(/\]\]/, '').replace(/^!/, '');
        
        const file = this.app.vault.getAbstractFileByPath(cleanPath);
        if (file && file instanceof TFile) {
            return this.app.vault.getResourcePath(file);
        }
        
        const allFiles = this.app.vault.getFiles();
        const foundFile = allFiles.find(f => f.name === cleanPath || f.path === cleanPath);
        if (foundFile) {
            return this.app.vault.getResourcePath(foundFile);
        }
        
        return path;
    }

    private applyTextStyles(contentDiv: HTMLElement, config: WindowConfig) {
        if (config.textColor) {
            contentDiv.style.color = config.textColor;
        }
        if (config.fontSize) {
            contentDiv.style.fontSize = config.fontSize;
        }
        if (config.fontFamily) {
            contentDiv.style.fontFamily = config.fontFamily;
        }
        if (config.fontWeight) {
            contentDiv.style.fontWeight = config.fontWeight;
        }
        if (config.textAlign) {
            contentDiv.style.textAlign = config.textAlign;
        }
        if (config.textPadding) {
            contentDiv.style.padding = config.textPadding;
        }
        if (config.lineHeight) {
            contentDiv.style.lineHeight = config.lineHeight;
        }
        if (config.textShadow) {
            contentDiv.style.textShadow = config.textShadow;
        }
        
        if (config.textVerticalAlign) {
            contentDiv.style.display = 'flex';
            contentDiv.style.flexDirection = 'column';
            
            switch(config.textVerticalAlign) {
                case 'top':
                    contentDiv.style.justifyContent = 'flex-start';
                    break;
                case 'center':
                    contentDiv.style.justifyContent = 'center';
                    break;
                case 'bottom':
                    contentDiv.style.justifyContent = 'flex-end';
                    break;
            }
        }
    }

    // 获取动画配置
    private getAnimationConfig(config: WindowConfig): { start: any; end: any; duration: string; easing: string } {
        const animationName = config.animation || 'fade-in';
        const duration = config.animationDuration || '0.3s';
        
        // 检查是否是预设动画
        const preset = PRESET_ANIMATIONS[animationName as keyof typeof PRESET_ANIMATIONS];
        
        if (preset) {
            return {
                start: preset.start,
                end: preset.end,
                duration: duration,
                easing: ('easing' in preset ? preset.easing : undefined) || 'ease-out'
            };
        }
        
        // 兼容旧的配置方式
        const anim = animationName;
        const origin = config.origin || '中';
        const type = config.type || '滑入';
        
        let startTransform = '';
        let endTransform = '';
        
        switch(origin) {
            case '左上':
                endTransform = 'translate(0, 0)';
                break;
            case '右上':
                endTransform = 'translate(0, 0)';
                break;
            case '左下':
                endTransform = 'translate(0, 0)';
                break;
            case '右下':
                endTransform = 'translate(0, 0)';
                break;
            default:
                endTransform = 'translate(-50%, -50%)';
        }
        
        if (type === '缩放') {
            startTransform = `${endTransform} scale(0.5)`;
            endTransform = `${endTransform} scale(1)`;
        } else {
            switch(anim) {
                case '左':
                    startTransform = 'translateX(-100px)';
                    break;
                case '右':
                    startTransform = 'translateX(100px)';
                    break;
                case '上':
                    startTransform = 'translateY(-100px)';
                    break;
                case '下':
                    startTransform = 'translateY(100px)';
                    break;
                default:
                    startTransform = endTransform;
            }
        }
        
        return {
            start: { opacity: 0, transform: startTransform },
            end: { opacity: 1, transform: endTransform },
            duration: duration,
            easing: 'cubic-bezier(0.16, 1, 0.3, 1)'
        };
    }

    async createFloatingWindow(config: WindowConfig, ctx: MarkdownPostProcessorContext) {
        if (config.title) {
            const existing = document.querySelector(`.custom-popup[data-title="${config.title}"]`);
            if (existing) this.closePopup(existing as HTMLElement);
        }

        const popup = document.createElement('div');
        popup.classList.add('custom-popup');
        popup.id = `popup-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`; // 添加此行
        if (config.title) {
            popup.setAttribute('data-title', config.title);
        }

        if (config.hideTitleBar === 'true') {
            popup.classList.add('no-title-bar');
        }

        // 设置位置
        if (config.top) popup.style.top = config.top;
        if (config.left) popup.style.left = config.left;
        if (config.bottom) popup.style.bottom = config.bottom;
        if (config.right) popup.style.right = config.right;

        if (!config.top && !config.bottom && !config.left && !config.right) {
            const origin = config.origin || '中';
            popup.style.position = 'fixed';
            switch(origin) {
                case '左上':
                    popup.style.top = '20px';
                    popup.style.left = '20px';
                    popup.style.transform = 'none';
                    break;
                case '右上':
                    popup.style.top = '20px';
                    popup.style.right = '20px';
                    popup.style.transform = 'none';
                    break;
                case '左下':
                    popup.style.bottom = '20px';
                    popup.style.left = '20px';
                    popup.style.transform = 'none';
                    break;
                case '右下':
                    popup.style.bottom = '20px';
                    popup.style.right = '20px';
                    popup.style.transform = 'none';
                    break;
                default:
                    popup.style.top = '50%';
                    popup.style.left = '50%';
                    popup.style.transform = 'translate(-50%, -50%)';
            }
        } else {
            // popup.style.transform = 'none';
        }

        // 设置尺寸
        const width = config.width || '400px';
        const height = config.height || 'auto';
        popup.style.width = width;
        
        if (config.mediaHeight && (config.video || config.bgImage)) {
            popup.style.height = 'auto';
        } else {
            popup.style.height = height;
        }

        // 设置样式参数
        if (config.bgColor) popup.style.backgroundColor = config.bgColor;
        if (config.bgOpacity) popup.style.opacity = config.bgOpacity;
        if (config.borderRadius) popup.style.borderRadius = config.borderRadius;
        if (config.shadow) popup.style.boxShadow = config.shadow;
        if (config.zIndex) popup.style.zIndex = config.zIndex;

        // 设置背景图片
        if (config.bgImage) {
            const imgUrl = await this.resolveResource(config.bgImage);
            popup.style.backgroundImage = `url('${imgUrl}')`;
            
            const fitMode = config.bgImageFit || 'cover';
            switch(fitMode) {
                case 'cover':
                    popup.style.backgroundSize = 'cover';
                    break;
                case 'contain':
                    popup.style.backgroundSize = 'contain';
                    break;
                case 'fill':
                    popup.style.backgroundSize = '100% 100%';
                    break;
                default:
                    popup.style.backgroundSize = 'cover';
            }
            
            popup.style.backgroundPosition = 'center';
            popup.style.backgroundRepeat = 'no-repeat';
            
            if (config.bgOpacity) {
                popup.style.backgroundBlendMode = 'overlay';
            }
        }

        // 播放音效
        if (config.sound) {
            const soundUrl = await this.resolveResource(config.sound);
            const audio = new Audio(soundUrl);
            const volume = config.soundVolume ? parseFloat(config.soundVolume) : 0.5;
            audio.volume = Math.min(1, Math.max(0, volume));
            audio.play().catch(e => console.log('音效播放失败:', e));
        }

        // 添加标题栏
        let titleBar: HTMLElement | null = null;
        if (config.title && config.hideTitleBar !== 'true') {
            titleBar = popup.createEl('div', { cls: 'popup-title-bar' });
            
            titleBar.style.display = 'flex';
            titleBar.style.alignItems = 'center';
            titleBar.style.justifyContent = 'space-between';
            
            if (config.titleBgColor) {
                titleBar.style.backgroundColor = config.titleBgColor;
            }
            
            if (config.titleBarHeight) {
                titleBar.style.height = config.titleBarHeight;
                titleBar.style.minHeight = config.titleBarHeight;
            }
            
            const titleContainer = titleBar.createEl('div', { cls: 'popup-title-container' });
            titleContainer.style.flex = '1';
            titleContainer.style.display = 'flex';
            
            const titleAlign = config.titleAlign || 'left';
            switch(titleAlign) {
                case 'center':
                    titleContainer.style.justifyContent = 'center';
                    break;
                case 'right':
                    titleContainer.style.justifyContent = 'flex-end';
                    break;
                default:
                    titleContainer.style.justifyContent = 'flex-start';
            }
            
            const titleText = titleContainer.createEl('span', { text: config.title, cls: 'popup-title' });
            
            if (config.titleColor) {
                titleText.style.color = config.titleColor;
            }
            if (config.titleFontSize) {
                titleText.style.fontSize = config.titleFontSize;
            }
            if (config.titleFontFamily) {
                titleText.style.fontFamily = config.titleFontFamily;
            }
            if (config.titleFontWeight) {
                titleText.style.fontWeight = config.titleFontWeight;
            }
            if (config.titleTextShadow) {
                titleText.style.textShadow = config.titleTextShadow;
            }
            
            if (config.showCloseButton !== 'false') {
                const closeBtn = titleBar.createEl('button', { text: '×', cls: 'popup-close' });
                closeBtn.onclick = () => this.closePopup(popup);
                closeBtn.style.flexShrink = '0';
                
                if (config.titleColor) {
                    closeBtn.style.color = config.titleColor;
                }
                
                if (titleAlign === 'center') {
                    const spacer = titleBar.createEl('div', { cls: 'popup-title-spacer' });
                    spacer.style.width = closeBtn.offsetWidth + 'px';
                    spacer.style.flexShrink = '0';
                    spacer.style.visibility = 'hidden';
                    titleBar.insertBefore(spacer, closeBtn);
                }
            } else if (titleAlign === 'center') {
                titleContainer.style.width = '100%';
            }
            
            if (config.draggable === 'true') {
                this.makeDraggable(popup, titleBar);
            }
        } else if (config.showCloseButton !== 'false') {
            const closeBtn = popup.createEl('button', { text: '×', cls: 'popup-close floating' });
            closeBtn.onclick = () => this.closePopup(popup);
        }

        // 内容区域
        const contentDiv = popup.createEl('div', { cls: 'popup-content' });
        
        this.applyTextStyles(contentDiv, config);
        
        if (config.video) {
            const videoUrl = await this.resolveResource(config.video);
            const videoContainer = contentDiv.createEl('div', { cls: 'media-container' });
            
            const video = videoContainer.createEl('video');
            video.src = videoUrl;
            
            if (config.mediaWidth) video.style.width = config.mediaWidth;
            if (config.mediaHeight) video.style.height = config.mediaHeight;
            video.style.display = 'block';
            video.style.margin = '0 auto';
            
            if (config.videoAutoPlay === 'true' || true) {
                video.autoplay = true;
            }
            if (config.videoLoop === 'true') {
                video.loop = true;
            }
            video.controls = true;
            
            if (config.content.trim()) {
                const textDiv = contentDiv.createEl('div', { cls: 'media-text' });
                if (config.textColor) textDiv.style.color = config.textColor;
                if (config.fontSize) textDiv.style.fontSize = config.fontSize;
                if (config.fontFamily) textDiv.style.fontFamily = config.fontFamily;
                if (config.textAlign) textDiv.style.textAlign = config.textAlign;
                textDiv.innerHTML = config.content.replace(/\n/g, '<br>');
            }
        } else {
            let processedContent = config.content;
            const linkRegex = /\[\[([^\]]+)\]\]/g;
            const matches = [...config.content.matchAll(linkRegex)];
            
            for (const match of matches) {
                const fullMatch = match[0];
                const linkPath = match[1];
                const resourceUrl = await this.resolveResource(linkPath);
                if (resourceUrl !== linkPath) {
                    if (linkPath.match(/\.(jpg|jpeg|png|gif|webp)$/i)) {
                        const imgWidth = config.mediaWidth || '100%';
                        const imgHeight = config.mediaHeight || 'auto';
                        processedContent = processedContent.replace(
                            fullMatch, 
                            `<div class="image-wrapper"><img src="${resourceUrl}" style="width: ${imgWidth}; height: ${imgHeight}; object-fit: contain; display: block; margin: 0 auto;" /></div>`
                        );
                    } else if (linkPath.match(/\.(mp4|webm|ogg)$/i)) {
                        const videoWidth = config.mediaWidth || '100%';
                        const videoHeight = config.mediaHeight || 'auto';
                        processedContent = processedContent.replace(
                            fullMatch, 
                            `<video src="${resourceUrl}" controls style="width: ${videoWidth}; height: ${videoHeight}; display: block; margin: 0 auto;"></video>`
                        );
                    } else {
                        processedContent = processedContent.replace(fullMatch, `<a href="${resourceUrl}" target="_blank">${linkPath}</a>`);
                    }
                }
            }
            
            contentDiv.innerHTML = processedContent.replace(/\n/g, '<br>');
            
            if (config.content.match(/\[\[.*\.(jpg|jpeg|png|gif|webp)\]\]/) && !config.content.match(/[^\[]/)) {
                contentDiv.classList.add('pure-image-content');
            }
        }

        popup.appendChild(contentDiv);
        document.body.appendChild(popup);
        this.activePopups.add(popup);

        if (config.closeOnClickOutside === 'true') {
            popup.setAttribute('data-close-on-click', 'true');
        }

        if (config.autoClose && config.autoClose !== 'false') {
            const delay = parseInt(config.autoClose);
            if (!isNaN(delay) && delay > 0) {
                setTimeout(() => {
                    if (popup.parentElement) {
                        this.closePopup(popup);
                    }
                }, delay);
            }
        }

        // 应用入场动画
        this.applyEntryAnimation(popup, config);
    }

    // // 应用入场动画（支持预设动画和自定义时长）
    // private applyEntryAnimation(element: HTMLElement, config: WindowConfig) {
    //     void element.offsetWidth;
        
    //     const animConfig = this.getAnimationConfig(config);
        
    //     // 使用 transition 实现平滑动画
    //     element.style.transition = `all ${animConfig.duration} ${animConfig.easing}`;
    //     element.style.opacity = '0';
        
    //     // 应用起始样式
    //     Object.assign(element.style, animConfig.start);
        
    //     // 强制重绘后应用最终样式
    //     requestAnimationFrame(() => {
    //         element.style.opacity = '1';
    //         Object.assign(element.style, animConfig.end);
            
    //         // 清理 transition，避免影响后续操作
    //         setTimeout(() => {
    //             element.style.transition = '';
    //         }, parseFloat(animConfig.duration) * 1000);
    //     });
    // }

    // 替换原有的 applyEntryAnimation 方法
    private applyEntryAnimation(element: HTMLElement, config: WindowConfig) {
        const animConfig = this.getAnimationConfig(config);
        const duration = animConfig.duration;
        const easing = animConfig.easing;
        const styleId = `animation-style-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const animationName = `popup-entry-${styleId}`;

        // --- 修复点：智能构建 Transform ---
        // 获取元素当前的 transform (即 createFloatingWindow 中设置的 translate(-50%, -50%))
        const currentTransform = element.style.transform || '';

        // 构建起始和结束的完整 Transform
        // 原则：动画的 transform (如 scale) + 定位的 transform (translate)
        // 我们假设动画的 transform 是在定位之后应用的
        let startTransform = '';
        let endTransform = '';

        // 处理起始状态
        if (animConfig.start.transform) {
            // 如果动画有 transform，将其放在定位 transform 之前
            // 例如：scale(0.5) translate(-50%, -50%)
            startTransform = `${animConfig.start.transform} ${currentTransform}`.trim();
        } else {
            startTransform = currentTransform; // 如果没有动画 transform，只保留定位
        }

        // 处理结束状态
        if (animConfig.end.transform) {
            endTransform = `${animConfig.end.transform} ${currentTransform}`.trim();
        } else {
            endTransform = currentTransform;
        }

        // 构建 Keyframes CSS 字符串
        let keyframesCss = `@keyframes ${animationName} { from {`;
        
        // 起始状态
        if (animConfig.start.opacity !== undefined) {
            keyframesCss += `opacity: ${animConfig.start.opacity};`;
        }
        if (startTransform) {
            keyframesCss += `transform: ${startTransform};`;
        }
        keyframesCss += ` } to {`;
        
        // 结束状态
        if (animConfig.end.opacity !== undefined) {
            keyframesCss += `opacity: ${animConfig.end.opacity};`;
        }
        if (endTransform) {
            keyframesCss += `transform: ${endTransform};`;
        }
        keyframesCss += ` } }`;

        // 创建 style 标签
        const style = document.createElement('style');
        style.id = styleId;
        // 注意：这里我们不再在 CSS 类中写 animation，只注入 keyframes
        style.textContent = keyframesCss;
        document.head.appendChild(style);
        this.animationStyles.set(element.id, style);

        // --- 修复点：只设置动画属性，不覆盖定位 ---
        // 保存原始定位 transform
        const originalTransform = element.style.transform;

        // 设置初始状态 (只设置 opacity 和 动画 transform，保留定位 transform)
        element.style.opacity = animConfig.start.opacity?.toString() || '1';
        if (animConfig.start.transform) {
            // 临时组合：动画起始 + 定位
            element.style.transform = `${animConfig.start.transform} ${originalTransform}`.trim();
        }

        // 强制重绘
        void element.offsetWidth;

        // 启动动画
        // 这里使用 animation，并在结束时恢复 transform 为纯定位值
        element.style.animation = `${animationName} ${duration} ${easing} forwards`;

        // 动画结束后，清理 animation 属性，只保留定位 transform
        // const onAnimationEnd = () => {
        //     element.removeEventListener('animationend', onAnimationEnd);
        //     element.style.animation = '';
        //     // 动画结束后，恢复为纯定位 transform (translate)
        //     element.style.transform = originalTransform;
        // };
        // element.addEventListener('animationend', onAnimationEnd);
    }

    makeDraggable(element: HTMLElement, handle: HTMLElement) {
        let isDragging = false;
        let startX = 0;
        let startY = 0;
        let initialLeft = 0;
        let initialTop = 0;

        handle.style.cursor = 'move';
        
        const onMouseMove = (e: MouseEvent) => {
            if (!isDragging) return;
            
            const dx = e.clientX - startX;
            const dy = e.clientY - startY;
            
            element.style.left = `${initialLeft + dx}px`;
            element.style.top = `${initialTop + dy}px`;
            element.style.right = 'auto';
            element.style.bottom = 'auto';
            element.style.transform = 'none';
        };
        
        const onMouseUp = () => {
            isDragging = false;
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
        };
        
        handle.addEventListener('mousedown', (e) => {
            isDragging = true;
            startX = e.clientX;
            startY = e.clientY;
            
            const rect = element.getBoundingClientRect();
            initialLeft = rect.left;
            initialTop = rect.top;
            
            document.addEventListener('mousemove', onMouseMove);
            document.addEventListener('mouseup', onMouseUp);
            e.preventDefault();
        });
    }

    onunload() {
        this.activePopups.forEach(popup => popup.remove());
        this.activePopups.clear();
        this.animationStyles.forEach(style => style.remove());
        this.animationStyles.clear();
    }
}