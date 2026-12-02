# Gallery Viewer
Web component that lets your image be easily navigated.

## Properties
- Loads valid image content from mutliple source provided
- Keyboard image navigation
- Let user select desired image to view from the thumbnails list
- Adjustable width and height to be placed anywhere is wanted
- Image zoom, pan
- Ability for the gallery only to be fullscreen, if the browser supports

## How to use the component in your project
Working example is found in [*index.html*](./index.html) , which is the same as [this web page](https://boredcraft.github.io/GalleryViewer)

AVOID moving the content of module directory to prevent breaking the functionality.
Unless you are planning to restructure paths used in javascript file.

1. **Starting point**

Include the component in your page 
```javascript
<script src="module/GalleryViewer.js" type="module"></script>
```

2. **Put the component in html**

Place *gallery-viewer-element* in a html element wrapper, to control its size. The component will take 100%  width and height of its parent. If the parent, does not have defined size, the component will not be visible.

```html
<div id="container">
        <gallery-viewer-element keepThumbnails="true" thumbnailLoadLatency="200" keyboardActions="true"></gallery-viewer-element>
 </div>
```
The wrapper, in this case #container will make the gallery component use whole viewport.

```css
#container {
  height: 100vh;
  width: 100%;  
}
```
3. **Understand the attributes**

|attribute|accepted values|what it does|
|-| - |- |
|keepThumbnails|(true/false)| Enables the thumbnails to be showed, loaded and used for selection|
|thumbnailLoadLatency|Numeric value, will be used the integer part|Waiting time between requesting next thumbnail. In case the media server does not like multiple requests in short time|
|keyboardActions|(true/false)|Keyboard controlls to be enabled or disabled|

These attributes overrides the default attributes set in [config.json](./module/config.json), which are available for all instances of this component, unless the attributes has valued changed inline.

4. **Put the component in use**

It is required to define the logic when the page recognize the component`s function. Include the code block from bellow. Inside it you, will insert the required logic to feed data
```javascript
 customElements
        .whenDefined('gallery-viewer-element').then(() => {
          //logic
        })
```

5. **Component in javascript context**

*(inside the code block from section 4.)*

Select the component in javascript context 
```javascript
 const gallery = document.querySelector("gallery-viewer-element");
```
You can put an id if you want. In this example is assumed the need for only one component.


6. *Optionally* **Index change callback**

*(inside the code block from section 4.)*

You can set a callback, everytime the index of the image is changed.
  
**onChange** property stores the function to be called. It passes the index of the current selected image

```javascript
 gallery.onChange = (indexImage) => {
    console.log("index.html indexImage:", indexImage);
}
```
7. **Set sources**

*(inside the code block from section 4.)*

```javascript
 gallery.setSource(0, [
    [
        {
            imageSrc: "./img/s1/2.jpg",
            thumbnailSrc: "",
            nameImage: "1 2.jpg No thumbnail first source"
        },
    ]
]);
```

Use the method * gallery.setSource(indexImage, sources) *

**indexImage**, starting point for image navigation. First position is 0.

**sources**, 2d array. Stores 1 or multiple arrays representing the source for the component. When multiple sources are provided, it is required all of them to have the same length. Breaking the condition results the loading to stop and showing error related to different sizes of the sources
```json
[
    [
        {
            imageSrc: "./img/s1/1.jpg",
            thumbnailSrc: "./img/s1/1.jpg",
            nameImage: "1 1.jpg First source works"
        },
        {
            imageSrc: "./img/s1/2.jpg",
            thumbnailSrc: "",
            nameImage: "1 2.jpg No thumbnail first source"
        },
        {
            imageSrc: null,
            thumbnailSrc: "./img/s1/3.jpg",
            nameImage: "1 3.jpg No image first source"
        },
        {
            imageSrc: "./img/s1/4.jpg",
            thumbnailSrc: "./img/s1/4.jpg",
            nameImage: "1 4.jpg"
        },
        {
            imageSrc: "",
            thumbnailSrc: "",
            nameImage: "1 5.jpg Image and thumbnail from other source"
        },
        {
            imageSrc: "",
            thumbnailSrc: "./img/s1/6.jpg",
            nameImage: "1 6.jpg"
        },
        {
            imageSrc: "./img/s1/404.jpg",
            thumbnailSrc: "./img/s1/404.jpg",
            nameImage: "1 404.jpg"
        },
    ],
    ...
]
```

This json that is used to put the data into viewport and thumbnail zone.

**imageSrc**, path to the desired image to be fetched. If the value does not exist for this one, the component will iterate another source(if exists) to find its replacement. Failing to do it, will result in presenting error realated to this failure

**thumbnailSrc**, path to the desired image to be fetched as thumbnail. Can be the same as **imageSrc**. You decide. Failing in acquire the image for thumbnail,even after iterating in other sources(if exists), will result in a placement of [errorImageUnloaded.svg](./assets/errorImageUnloaded.svg).

**nameImage**, desired name to be shown for the current view image. It is not mandatory and can be empty.
```json
{
    imageSrc: "./img/s1/1.jpg",
    thumbnailSrc: "./img/s1/1.jpg",
    nameImage: "1 1.jpg First source works"
}
```
**You are now able to use it**

## In addition

You notice in  [*index.html*](./index.html) , there are these pieces of code
```javascript
let url = new URL(window.location.href);
let searchParamsURL = new URLSearchParams(url.search);
function getPageFromURL() {
    return searchParamsURL.get("page") && Number(searchParamsURL.get("page") - 1) || 0;
}
```
```javascript
gallery.onChange = (indexImage) => {
    console.log("index.html indexImage:", indexImage);
    searchParamsURL.set("page", indexImage + 1);
    url.search = searchParamsURL.toString();
    window.history.replaceState({ "indexImage": indexImage + 1 }, "", url);
}
 gallery.setSource(getPageFromURL(), ...);
```

This is an use case for the the component callback. You can set url parameter when a page is changed.

## Controls

### Keyboard

- "a" and "left arrow" keys, navigates to the previous image
- "d" and "right arrow" keys, navigates to the next image
- "q" and "up arrow" keys, navigates to the last image
- "e" and "down arrow" keys, navigates to the first image

### Mobile Screen
*Works in fullscreen mode*
- 2 fingers image zoom in out
- Double tap image zoom out
- One finger image pan

### Desktop  Screen
- Mouse wheel zoom in out
- Double click image zoom out
- Mouse hold pressed image pan

