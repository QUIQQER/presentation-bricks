/**
 * QUIQQER Open Video in Popup
 *
 * @author www.pcsg.de (Michael Danielczok)
 * @module package/quiqqer/presentation-bricks/bin/Controls/VideoInPopup
 *
 * @event onCloseVideo
 */
define('package/quiqqer/presentation-bricks/bin/Controls/VideoInPopup', [

    'qui/controls/Control',
    'qui/controls/windows/Popup',
    'Locale',
    'css!package/quiqqer/presentation-bricks/bin/Controls/VideoInPopup.css'

], function (QUIControl, QUIPopup, QUILocale) {
    "use strict";

    return new Class({

        Extends: QUIControl,
        Type   : 'package/quiqqer/presentation-bricks/bin/Controls/VideoInPopup',

        Binds: [
            '$onImport',
            'openVideo',
            'onWindowOpen'
        ],

        options: {
            video : '',
            poster: ''
        },

        initialize: function (options) {
            this.parent(options);
        },

        openPopup: function () {
            new QUIPopup({
                'class'           : 'qui-videoInPopup',
                buttons           : false,
                maxWidth          : 5000,
                maxHeight         : 5000,
                resizable         : false,
                backgroundClosable: false,
                draggable         : false,
                events            : {
                    onCreate: popup => {
                        const dialog = popup.getElm();
                        dialog.setAttribute('aria-label', QUILocale.get('quiqqer/presentation-bricks', 'control.video.dialog'));
                        dialog.addEventListener('keydown', event => {
                            if (event.key === 'Escape' && !event.defaultPrevented && !document.fullscreenElement) {
                                event.preventDefault();
                                popup.close();
                            }
                        });
                    },
                    onOpen: this.onWindowOpen,
                    onClose: () => {
                        this.fireEvent('closeVideo');
                    }
                }
            }).open();
        },

        /**
         * On Window open
         *
         * @param Window
         */
        onWindowOpen: function (Window) {
            const close = document.createElement('button');
            close.className = 'btn qui-videoInPopup-close';
            close.type = 'button';
            close.setAttribute('aria-label', QUILocale.get('quiqqer/core', 'close'));
            const icon = document.createElement('span');
            icon.className = 'fa fa-close';
            icon.setAttribute('aria-hidden', 'true');
            close.append(icon);
            close.addEventListener('click', () => Window.close());

            const Video = document.createElement('video');

            Video.src      = this.getAttribute('video');
            Video.poster   = this.getAttribute('poster');
            Video.autoplay = true;
            Video.controls = true;
            Video.muted    = false;
            Video.height   = 1920;
            Video.width    = 1080;

            // QUIPopup cannot enumerate the controls inside the video's shadow DOM.
            // Start backward navigation after the player so the browser visits its last control.
            const end = document.createElement('span');
            end.tabIndex = 0;
            end.addEventListener('focus', event => {
                if (event.relatedTarget !== close) {
                    close.focus({preventScroll: true});
                }
            });
            close.addEventListener('keydown', event => {
                if (event.key === 'Tab' && event.shiftKey) {
                    event.stopPropagation();
                    end.focus({preventScroll: true});
                }
            });
            Window.getContent().append(close, Video, end);
            Video.focus({preventScroll: true});
        }
    });
});
