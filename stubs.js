if (isTip) {
                        modal.querySelector('#ws-modal-close').onclick = () => {
                            close();
                            resolve({}); // Resolve gracefully even though we didn't mechanically transact
                        };
                    } else {
                        // ... post comment logic
                    }