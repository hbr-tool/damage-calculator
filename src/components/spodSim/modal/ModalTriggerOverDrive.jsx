import React from "react";
import overdriveIcons from 'assets/overdrive';

const ModalTriggerOverDrive = ({ closeModal, triggerOverDrive, overDriveLevel, maxOverDriveGauge }) => {

    const selectOverDrive = (overDriveLevel) => {
        triggerOverDrive(true, overDriveLevel);
        closeModal();
    }
    return (
        <div className="p-6">
            <div>
                <label className="modal_label">レベル選択</label>
            </div>
            <div className="flex justify-center">
                {Array.from({ length: overDriveLevel }, (_, i) => i + 1).map((gauge) =>
                    <React.Fragment key={gauge}>
                        {maxOverDriveGauge <= 300 ?
                            <img className="od_number" src={overdriveIcons[`ButtonOverdrive${gauge}Default`]} alt={`Overdrive${gauge}`}
                                onClick={() => selectOverDrive(gauge)} />
                            :
                            <img className="od_number" src={overdriveIcons[`ButtonOverdrive${gauge}PentagonDefault`]} alt={`Overdrive${gauge}`}
                                onClick={() => selectOverDrive(gauge)} />
                        }
                    </React.Fragment>
                )}
            </div>
        </div>
    )
};

export default ModalTriggerOverDrive;