import config from "./config.json" with  {type: "json"};
await fetch(new URL("./gallery_viewer.html", import.meta.url)).then(response => {
    if (response.ok) {
        return response.text();
    } else {
        throw new Error("Required html template not loaded");
    }
}).then(html => {
    html = html.replace(
        'href="./galleryViewer.css"',
        `href="${new URL("./galleryViewer.css", import.meta.url).href}"`
    );
    class GalleryViewerElement extends HTMLElement {
        constructor() {
            super();
            this.indexSource = 0;
            this.sources = [];
            this.thumbnailsList = []
            this.isOperable = false;
            this.indexImage = 0;
            this.isThumbailsHolderToggled = false;
            this.isFullScreenToggled = false;
            this.pinchInitialized = false;
            this.onChange = null;
            this.zoom = 1;
            this.minZoom = 1;
            this.maxZoom = 10;
            this.imageHolder = null;
            this.galleryImage = null;
            this.position = { x: 0, y: 0 };
            this.dragStart = { x: 0, y: 0 };
            this.pointers = new Map();
            this.lastPinchDistance = 0;
            this.lastTapTime = 0;
            this.doubleTapDelay = 300;

            const shadowRoot = this.attachShadow({ mode: 'open' });
            const template = document.createElement("template");
            template.innerHTML = html;
            shadowRoot.appendChild(template.content.cloneNode(true));
        }
        set onchange(callback) {
            this.onChange = callback;
        }
        connectedCallback() {
            console.info("Gallery deployed");

            this.manipulateSignContainer(true, "loading", "Loading media...");

            this.thumbnailsContainer = this.shadowRoot.getElementById("thumbnails-container");

            this.backFinalAction = this.shadowRoot.querySelector("#back-final-action")
            this.backFinalAction.children[0].src = new URL("../assets/arrow_last.svg", import.meta.url).href;

            this.backAction = this.shadowRoot.querySelector("#back-action")
            this.backAction.children[0].src = new URL("../assets/arrow_next.svg", import.meta.url).href;

            this.forwardAction = this.shadowRoot.querySelector("#forward-action")
            this.forwardAction.children[0].src = new URL("../assets/arrow_next.svg", import.meta.url).href;

            this.forwardFinalAction = this.shadowRoot.querySelector("#forward-final-action")
            this.forwardFinalAction.children[0].src = new URL("../assets/arrow_last.svg", import.meta.url).href;

            this.backFinalAction.addEventListener("click", () => { this.backFinalActionCallBack(); });
            this.backAction.addEventListener("click", () => { this.backActionCallback(); });
            this.forwardAction.addEventListener("click", () => { this.forwardActionCallback(); });
            this.forwardFinalAction.addEventListener("click", () => { this.forwardFinalActionCallback(); });

            this.prepareConfigurations();
            if (this.keyboardActions) {
                window.addEventListener("keydown", (e) => {
                    console.log(e.code);
                    switch (e.code) {
                        case "ArrowLeft":
                        case "KeyA":
                            this.backActionCallback();
                            break;
                        case "KeyD":
                        case "ArrowRight":
                            this.forwardActionCallback();
                            break;
                        case "ArrowDown":
                        case "KeyQ":
                            this.backFinalActionCallBack();
                            break;

                        case "ArrowUp":
                        case "KeyE":
                            this.forwardFinalActionCallback();
                            break;
                    }
                })
            }
            const galleryViewerContainer = this.shadowRoot.querySelector("#gallery-viewer-container");

            const optionScale = this.shadowRoot.querySelector("#scale");
            optionScale.children[0].src = new URL("../assets/scaleUP.svg", import.meta.url).href;
            if (galleryViewerContainer.requestFullscreen || galleryViewerContainer.webkitRequestFullscreen) {
                optionScale.style.display = "block";
                optionScale.addEventListener("click", () => {
                    this.isFullScreenToggled = !this.isFullScreenToggled;
                    if (this.isFullScreenToggled) {
                        optionScale.children[0].src = new URL("../assets/scaleDOWN.svg", import.meta.url).href;
                        if (galleryViewerContainer.requestFullscreen) {
                            galleryViewerContainer.requestFullscreen();
                        }
                        if (galleryViewerContainer.webkitRequestFullscreen) {
                            galleryViewerContainer.webkitRequestFullscreen();
                        }
                    } else {
                        optionScale.children[0].src = new URL("../assets/scaleUP.svg", import.meta.url).href;
                        document.exitFullscreen();
                    }
                });
            }
            else {
                optionScale.parentElement.removeChild(optionScale);
            }


            this.imageHolder = this.shadowRoot.getElementById("image-holder");
            this.imageHolder.addEventListener("wheel", (event) => {
                event.preventDefault();

                const factor = event.deltaY < 0 ? 1.15 : 1 / 1.15;

                this.zoomAt(event.clientX, event.clientY, factor);
            }, { passive: false });

            this.imageHolder.addEventListener("pointerdown", (event) => {

                if (event.pointerType === "mouse" && event.button !== 0) return;

                // Double tap detection
                if (event.pointerType === "touch") {

                    const now = Date.now();

                    if (
                        this.pointers.size === 0 &&
                        now - this.lastTapTime < this.doubleTapDelay
                    ) {
                        event.preventDefault();

                        this.lastTapTime = 0;
                        this.fitImage();

                        return;
                    }

                    if (this.pointers.size === 0) {
                        this.lastTapTime = now;
                    }
                }

                event.preventDefault();

                this.imageHolder.setPointerCapture(event.pointerId);

                this.pointers.set(event.pointerId, {
                    x: event.clientX,
                    y: event.clientY
                });

                if (this.pointers.size === 1) {

                    this.dragStart = {
                        x: event.clientX - this.position.x,
                        y: event.clientY - this.position.y
                    };

                    this.imageHolder.classList.add("dragging");

                } else if (this.pointers.size === 2) {

                    const pts = [...this.pointers.values()];

                    this.lastPinchDistance = Math.hypot(
                        pts[1].x - pts[0].x,
                        pts[1].y - pts[0].y
                    );

                    this.pinchInitialized = true;

                    this.imageHolder.classList.remove("dragging");
                }

            }, { passive: false });

            this.imageHolder.addEventListener("pointermove", (event) => {

                if (!this.pointers.has(event.pointerId)) return;

                this.pointers.set(event.pointerId, {
                    x: event.clientX,
                    y: event.clientY
                });

                if (this.pointers.size === 1) {

                    this.position.x = event.clientX - this.dragStart.x;
                    this.position.y = event.clientY - this.dragStart.y;

                    this.updateImage();

                } else if (this.pointers.size === 2) {

                    const pts = [...this.pointers.values()];

                    const distance = Math.hypot(
                        pts[1].x - pts[0].x,
                        pts[1].y - pts[0].y
                    );

                    const centerX = (pts[0].x + pts[1].x) / 2;
                    const centerY = (pts[0].y + pts[1].y) / 2;

                    if (!this.pinchInitialized) {

                        this.lastPinchDistance = distance;
                        this.pinchInitialized = true;

                        return;
                    }

                    if (this.lastPinchDistance > 0) {

                        this.zoomAt(
                            centerX,
                            centerY,
                            distance / this.lastPinchDistance
                        );

                    }

                    this.lastPinchDistance = distance;
                }

            });
            this.imageHolder.addEventListener("pointerup", (event) => {
                this.endPointer(event);
            });

            this.imageHolder.addEventListener("pointercancel", (event) => {
                this.endPointer(event);
            });

            this.imageHolder.addEventListener("dblclick", (event) => {
                event.preventDefault();
                this.fitImage();
            });

            window.addEventListener("resize", () => {
                this.fitImage();
            });

            // this.imageHolder.addEventListener("touchstart", this.preventDefault);

            // this.imageHolder.addEventListener("touchmove", this.preventDefault);

            // this.imageHolder.addEventListener("touchend", this.preventDefault);

            // this.imageHolder.addEventListener("contextmenu", this.preventDefault);

            this.galleryImage = this.shadowRoot.getElementById("gallery-image");
            this.resizeObserver = new ResizeObserver(() => {
                if (!this.galleryImage?.naturalWidth) return;
                if (this.pointers.size > 0) return;
                this.fitImage();
            });

            this.resizeObserver.observe(this.imageHolder);
        }
        preventDefault(event) {
            event.preventDefault();
        }
        prepareConfigurations() {
            const attributeKeepThumbnails = this.getAttribute("keepThumbnails");
            const attributeThumbnailLoadLatency = this.getAttribute("thumbnailLoadLatency");
            const attributeKeyboardActions = this.getAttribute("keyboardActions");


            this.keepThumbnails = attributeKeepThumbnails != null && attributeKeepThumbnails.length > 0 ? attributeKeepThumbnails === "true" : config.keepThumbnails;
            this.thumbnailLoadLatency = attributeThumbnailLoadLatency && parseInt(attributeThumbnailLoadLatency) || parseInt(config.thumbnailLoadLatency);
            this.keyboardActions = attributeKeyboardActions != null && attributeKeyboardActions.length > 0 ? attributeKeyboardActions === "true" : config.keyboardActions;
            console.table({
                "keepThumbnails": this.keepThumbnails,
                "thumbnailLoadLatency": this.thumbnailLoadLatency,
                "keyboardActions": this.keyboardActions,
            });
        }

        backFinalActionCallBack() {
            if (this.isOperable) {
                this.indexImage = 0;
                this.setGalleryImage();
            }
        }

        backActionCallback() {
            if (this.isOperable) {
                this.indexImage--;
                this.setGalleryImage();
            }
        }

        forwardActionCallback() {
            if (this.isOperable) {
                this.indexImage++;
                this.setGalleryImage();
            }

        }
        forwardFinalActionCallback() {
            if (this.isOperable) {
                this.indexImage = this.sources[this.indexSource].length - 1;
                this.setGalleryImage();
            }
        }

        manipulateSignContainer(isVisible, signType, message) {
            let movementSignContainer = this.shadowRoot.getElementById("movement-sign-container");
            let signText = this.shadowRoot.getElementById("sign-text");
            let movementSignImage = this.shadowRoot.getElementById("movement-sign-image");
            signText.innerHTML = message;
            movementSignContainer.style.display = isVisible ? "flex" : "none";
            signType && (movementSignImage.src = new URL(`../assets/${signType}.svg`, import.meta.url).href);
        }

        loadImage() {
            console.info("Index of image", this.indexImage);
            console.info("Load from source :", this.indexSource + 1, " of ", this.sources.length);
            this.galleryImage.src = this.sources[this.indexSource][this.indexImage]?.imageSrc || "";
        }

        toggleThumbnailHolder() {
            this.isThumbailsHolderToggled = !this.isThumbailsHolderToggled;
            console.log(this.isThumbailsHolderToggled);
            this.shadowRoot.querySelector("#thumbnails-holder").style.display = this.isThumbailsHolderToggled ? "flex" : "none";
        }

        setSource(indexImage, sources) {
            this.sources = sources;
            console.info("Sources:", this.sources);
            this.indexImage = indexImage;
            this.isOperable = this.sources && this.sources.length > 0;
            if (!(this.isOperable)) {
                this.manipulateSignContainer(true, "alert", "Media sources are not provided!");
                return;
            }
            const allSameLength = Array.isArray(sources) && sources.length > 0 &&
                sources.every(
                    arr => Array.isArray(arr) &&
                        arr.length === sources[0].length
                );
            if (!allSameLength) {
                this.manipulateSignContainer(true, "alert", "Provided media sources does not have the same length!");
                this.isOperable = false;
                return;
            }


            let toggleButtonThumbnails = this.shadowRoot.getElementById("thumbnails-toggler");
            toggleButtonThumbnails.children[0].src = new URL("../assets/thumbnails.svg", import.meta.url).href;
            if (this.keepThumbnails) {
                toggleButtonThumbnails.style.display = "block";
                toggleButtonThumbnails.addEventListener("click", () => {
                    this.toggleThumbnailHolder();
                });
                this.setThumbnails(this.thumbnailsContainer);
            } else {
                this.thumbnailsContainer.parentElement.removeChild(this.thumbnailsContainer);
            }

            this.setGalleryImage();
            this.shadowRoot.getElementById("total-images-number").innerHTML = this.sources[0].length;
        }

        async setThumbnails() {
            for (let indexThumbnail = 0; indexThumbnail < this.sources[0].length; indexThumbnail++) {
                const thumbnail = document.createElement("img");
                this.thumbnailsList.push(thumbnail);
                let indexSourceThumbnail = 0;
                thumbnail.onload = () => {
                    console.info("THUMBNAIL LOADED", indexThumbnail);
                }
                thumbnail.onerror = () => {
                    indexSourceThumbnail++;
                    if (indexSourceThumbnail < this.sources.length) {
                        thumbnail.src = this.sources[indexSourceThumbnail][indexThumbnail]?.thumbnailSrc || "";
                    } else {
                        thumbnail.src = new URL("../assets/errorImageUnloaded.svg", import.meta.url).href;
                        console.error("THUMBNAIL NOT LOADED", indexThumbnail);
                    }
                }
                thumbnail.onclick = () => {
                    this.indexImage = indexThumbnail;
                    this.setGalleryImage();
                    this.toggleThumbnailHolder();
                }
                thumbnail.src = this.sources[indexSourceThumbnail][indexThumbnail]?.thumbnailSrc || "";
                thumbnail.className = "thumbnail-image";
                this.thumbnailsContainer.appendChild(thumbnail);
                await this.sleep(this.thumbnailLoadLatency);
            }
            this.thumbnailsList[this.indexImage].classList.add("selected");
        }
        setGalleryImage() {
            this.manipulateSignContainer(true, "loading", "Loading media...");
            if (this.indexImage < 0) {
                this.indexImage = 0;
            } else if (this.indexImage >= this.sources[this.indexSource].length) {
                this.indexImage = this.sources[this.indexSource].length - 1;
            }
            this.onChange && this.onChange(this.indexImage);
            this.galleryImage.onload = () => {
                this.manipulateSignContainer(false, null, "");
                console.info("IMAGE LOADED");
                this.galleryImage.style.display = "block";
                this.fitImage();
                this.shadowRoot.querySelector("#left-part").innerHTML = this.sources[this.indexSource][this.indexImage]?.nameImage || "";
                this.indexSource = 0;
            };
            this.galleryImage.onerror = () => {
                this.galleryImage.style.display = "none";
                this.indexSource++;
                if (this.indexSource < this.sources.length) {
                    this.loadImage();
                } else {
                    this.indexSource = 0;
                    this.manipulateSignContainer(true, "alert", "Failed to load media!");
                    console.error("NO IMAGE");
                    this.shadowRoot.querySelector("#left-part").innerHTML = "Failed to get image name";
                }
            };
            this.galleryImage.style.display = "none";
            this.loadImage();
            this.shadowRoot.getElementById("current-image-counter").innerHTML = this.indexImage + 1;
            if (this.keepThumbnails) {
                this.thumbnailsList.forEach((thumbnail) => {
                    thumbnail.classList.remove("selected");
                })
                this.thumbnailsList[this.indexImage] && this.thumbnailsList[this.indexImage].classList.add("selected");
            }
        }

        resetGalleryZoom() {
            this.fitImage();
        }

        fitImage() {
            if (!this.galleryImage?.naturalWidth) return;

            const holderWidth = this.imageHolder.clientWidth;
            const holderHeight = this.imageHolder.clientHeight;

            // Container is not ready yet
            if (!holderWidth || !holderHeight) return;

            const imageWidth = this.galleryImage.naturalWidth;
            const imageHeight = this.galleryImage.naturalHeight;

            const scale = Math.min(
                holderWidth / imageWidth,
                holderHeight / imageHeight
            );

            const width = imageWidth * scale;
            const height = imageHeight * scale;

            this.galleryImage.style.width = `${width}px`;
            this.galleryImage.style.height = `${height}px`;

            this.zoom = 1;
            this.minZoom = 1;

            this.position = {
                x: (holderWidth - width) / 2,
                y: (holderHeight - height) / 2
            };

            this.updateImage();
        }

        updateImage() {
            this.galleryImage.style.transform =
                `translate(${this.position.x}px, ${this.position.y}px) scale(${this.zoom})`;
        }

        zoomAt(clientX, clientY, factor) {
            const rect = this.imageHolder.getBoundingClientRect();

            const mouseX = clientX - rect.left;
            const mouseY = clientY - rect.top;

            const newZoom = Math.max(
                this.minZoom,
                Math.min(this.maxZoom, this.zoom * factor)
            );

            if (newZoom === this.zoom) return;

            // Keep the point under the cursor stationary
            const imageX = (mouseX - this.position.x) / this.zoom;
            const imageY = (mouseY - this.position.y) / this.zoom;

            this.position.x = mouseX - imageX * newZoom;
            this.position.y = mouseY - imageY * newZoom;

            this.zoom = newZoom;

            this.updateImage();
        }


        endPointer(event) {

            this.pointers.delete(event.pointerId);

            this.lastPinchDistance = 0;
            this.pinchInitialized = false;

            if (this.pointers.size === 0) {

                this.imageHolder.classList.remove("dragging");

            } else if (this.pointers.size === 1) {

                const remaining = [...this.pointers.values()][0];

                this.dragStart = {
                    x: remaining.x - this.position.x,
                    y: remaining.y - this.position.y
                };

            }
        }
        sleep(time) {
            return new Promise((resolve) => setTimeout(resolve, time));
        }
    }
    customElements.define('gallery-viewer-element', GalleryViewerElement);
}).catch((error) => {
    console.error(error);
});
