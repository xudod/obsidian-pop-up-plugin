import { Plugin, MarkdownPostProcessorContext, TFile } from 'obsidian';

interface WindowConfig {
    title?: string;
    width?: string;
    height?: string;
    top?: string;
    left?: string;
    bottom?: string;
    right?: string;
    animation?: string;
    origin?: string;
    type?: string;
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
    
    // 新增文字样式参数
    textColor?: string;          // 文字颜色
    fontSize?: string;           // 文字大小
    fontFamily?: string;         // 字体
    fontWeight?: string;         // 字体粗细
    textAlign?: string;          // 文字对齐：left, center, right
    textVerticalAlign?: string;  // 文字垂直对齐：top, center, bottom
    textPadding?: string;        // 文字内边距
    lineHeight?: string;         // 行高
    textShadow?: string;         // 文字阴影
    
    // 新增标题栏文字样式参数
    titleColor?: string;        // 标题文字颜色
    titleFontSize?: string;     // 标题文字大小
    titleFontFamily?: string;   // 标题字体
    titleFontWeight?: string;   // 标题字体粗细
    titleTextShadow?: string;   // 标题文字阴影
    titleBgColor?: string;      // 标题栏背景颜色
    titleBarHeight?: string;    // 标题栏高度
    titleAlign?: string;        // 新增：标题文字对齐方式：left, center, right
    
    content: string;
}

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

    private closePopup(popup: HTMLElement) {
        // 添加关闭动画类
        popup.classList.add('closing');
        
        // 监听动画结束事件
        const onAnimationEnd = () => {
            if (popup.parentElement) {
                popup.remove();
                this.activePopups.delete(popup);
            }
            popup.removeEventListener('animationend', onAnimationEnd);
        };
        
        popup.addEventListener('animationend', onAnimationEnd);
        
        // 设置超时保护（防止动画事件不触发）
        setTimeout(() => {
            if (popup.parentElement) {
                popup.remove();
                this.activePopups.delete(popup);
            }
        }, 300);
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

    // 应用文字样式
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
        
        // 设置垂直对齐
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

    async createFloatingWindow(config: WindowConfig, ctx: MarkdownPostProcessorContext) {
        if (config.title) {
            const existing = document.querySelector(`.custom-popup[data-title="${config.title}"]`);
            if (existing) this.closePopup(existing as HTMLElement);
        }

        const popup = document.createElement('div');
        popup.classList.add('custom-popup');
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
            popup.style.transform = 'none';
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

        // // 添加标题栏
        // let titleBar: HTMLElement | null = null;
        // if (config.title && config.hideTitleBar !== 'true') {
        //     titleBar = popup.createEl('div', { cls: 'popup-title-bar' });
        //     const titleText = titleBar.createEl('span', { text: config.title, cls: 'popup-title' });
            
        //     // 可以单独设置标题栏文字样式
        //     if (config.textColor) titleText.style.color = config.textColor;
        //     if (config.fontSize) titleText.style.fontSize = config.fontSize;
        //     if (config.fontFamily) titleText.style.fontFamily = config.fontFamily;
            
        //     if (config.showCloseButton !== 'false') {
        //         const closeBtn = titleBar.createEl('button', { text: '×', cls: 'popup-close' });
        //         closeBtn.onclick = () => this.closePopup(popup);
        //     }
            
        //     if (config.draggable === 'true') {
        //         this.makeDraggable(popup, titleBar);
        //     }
        // } else if (config.showCloseButton !== 'false') {
        //     const closeBtn = popup.createEl('button', { text: '×', cls: 'popup-close floating' });
        //     closeBtn.onclick = () => this.closePopup(popup);
        // }

        // 在 createFloatingWindow 方法中，修改标题栏创建部分
        // 添加标题栏
        let titleBar: HTMLElement | null = null;
        if (config.title && config.hideTitleBar !== 'true') {
            titleBar = popup.createEl('div', { cls: 'popup-title-bar' });
            
            // 设置标题栏的布局方式以支持居中
            titleBar.style.display = 'flex';
            titleBar.style.alignItems = 'center';
            titleBar.style.justifyContent = 'space-between';
            
            // 应用标题栏背景色
            if (config.titleBgColor) {
                titleBar.style.backgroundColor = config.titleBgColor;
            }
            
            // 设置标题栏高度
            if (config.titleBarHeight) {
                titleBar.style.height = config.titleBarHeight;
                titleBar.style.minHeight = config.titleBarHeight;
            }
            
            // 创建标题文字容器（用于实现居中）
            const titleContainer = titleBar.createEl('div', { cls: 'popup-title-container' });
            titleContainer.style.flex = '1';
            titleContainer.style.display = 'flex';
            
            // 根据对齐方式设置容器样式
            const titleAlign = config.titleAlign || 'left';
            switch(titleAlign) {
                case 'center':
                    titleContainer.style.justifyContent = 'center';
                    break;
                case 'right':
                    titleContainer.style.justifyContent = 'flex-end';
                    break;
                default: // 'left'
                    titleContainer.style.justifyContent = 'flex-start';
            }
            
            const titleText = titleContainer.createEl('span', { text: config.title, cls: 'popup-title' });
            
            // 单独设置标题文字样式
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
            
            // 添加关闭按钮（如果不隐藏）
            if (config.showCloseButton !== 'false') {
                const closeBtn = titleBar.createEl('button', { text: '×', cls: 'popup-close' });
                closeBtn.onclick = () => this.closePopup(popup);
                closeBtn.style.flexShrink = '0';  // 防止关闭按钮被压缩
                
                // 可选：设置关闭按钮颜色
                if (config.titleColor) {
                    closeBtn.style.color = config.titleColor;
                }
                
                // 当标题居中时，需要一个占位元素来平衡关闭按钮
                if (titleAlign === 'center') {
                    const spacer = titleBar.createEl('div', { cls: 'popup-title-spacer' });
                    spacer.style.width = closeBtn.offsetWidth + 'px';
                    spacer.style.flexShrink = '0';
                    spacer.style.visibility = 'hidden';
                    // 将占位符插入到关闭按钮之前
                    titleBar.insertBefore(spacer, closeBtn);
                }
            } else if (titleAlign === 'center') {
                // 如果没有关闭按钮，居中时不需要占位符
                titleContainer.style.width = '100%';
            }
            
            if (config.draggable === 'true') {
                this.makeDraggable(popup, titleBar);
            }
        }

        // 内容区域
        const contentDiv = popup.createEl('div', { cls: 'popup-content' });
        
        // 应用文字样式
        this.applyTextStyles(contentDiv, config);
        
        // 处理视频或图片媒体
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
                // 对文本内容也应用样式
                if (config.textColor) textDiv.style.color = config.textColor;
                if (config.fontSize) textDiv.style.fontSize = config.fontSize;
                if (config.fontFamily) textDiv.style.fontFamily = config.fontFamily;
                if (config.textAlign) textDiv.style.textAlign = config.textAlign;
                textDiv.innerHTML = config.content.replace(/\n/g, '<br>');
            }
        } else {
            // 处理内容中的Obsidian链接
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
            
            // 如果是纯图片内容，添加特殊样式类
            if (config.content.match(/\[\[.*\.(jpg|jpeg|png|gif|webp)\]\]/) && !config.content.match(/[^\[]/)) {
                contentDiv.classList.add('pure-image-content');
            }
        }

        popup.appendChild(contentDiv);
        document.body.appendChild(popup);
        this.activePopups.add(popup);

        // 播放音效
        if (config.sound) {
            const soundUrl = await this.resolveResource(config.sound);
            const audio = new Audio(soundUrl);
            const volume = config.soundVolume ? parseFloat(config.soundVolume) : 0.5;
            audio.volume = Math.min(1, Math.max(0, volume));
            audio.play().catch(e => console.log('音效播放失败:', e));
        }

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

        this.applyComplexAnimation(popup, config);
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

    applyComplexAnimation(element: HTMLElement, config: WindowConfig) {
        void element.offsetWidth;

        const anim = config.animation || '无';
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

        if (type === '缩放') {
            startTransform = `${startTransform} scale(0.5)`;
            endTransform = `${endTransform} scale(1)`;
        }

        const animationStyle = `
            @keyframes popupAnimation_${Date.now()} {
                0% {
                    opacity: 0;
                    transform: ${startTransform};
                }
                100% {
                    opacity: 1;
                    transform: ${endTransform};
                }
            }
            
            @keyframes popupClose {
                0% {
                    opacity: 1;
                    transform: ${endTransform};
                }
                100% {
                    opacity: 0;
                    transform: ${startTransform};
                }
            }
        `;
        
        const styleId = `popup-animation-${Date.now()}`;
        const style = document.createElement('style');
        style.id = styleId;
        style.textContent = animationStyle;
        document.head.appendChild(style);
        
        element.style.animation = `popupAnimation_${Date.now()} 0.3s ease-out forwards`;
        
        setTimeout(() => {
            style.remove();
        }, 300);
    }

    onunload() {
        this.activePopups.forEach(popup => popup.remove());
        this.activePopups.clear();
    }
}