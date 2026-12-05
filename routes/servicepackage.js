var express = require('express')
var router = express.Router()

const mysql = require('../repository/helper/bmssdb')
const helper = require('../repository/helper/customhelper')
const dictionary = require('../repository/helper/dictionary')
const { Validator } = require('../repository/controller/middleware')
const { Logger } = require('../repository/helper/logger')
const { DataModeling } = require('../repository/model/bmssmodel')
const verifyJWT = require('../repository/middleware/authenticator')
const { Select } = require('../repository/helper/dnconnect')
const { JsonResponseData } = require('../repository/helper/response')

/* GET home page. */
router.get('/', function (req, res, next) {
  Validator(req, res, 'servicepackage')
})
module.exports = router

router.get('/load', (req, res) => {
  try {
    let sql = 'select * from package'

    mysql.Selects(sql, (err, result) => {
      if (err) {
        console.error(err)
        return res.json({ msg: err })
      }

      if (result.length != 0) {
        let data = DataModeling(result, 'p_')
        res.json({ msg: 'success', data: data })
      } else {
        res.json({
          msg: 'success',
          data: result,
        })
      }
    })
  } catch (error) {
    res.json({
      msg: error,
    })
  }
})

router.post('/save', (req, res) => {
  try {
    let status = dictionary.GetValue(dictionary.ACT())
    let createdby = req.session.fullname == null ? 'DEV42' : req.session.fullname
    let createddate = helper.GetCurrentDatetime()
    const { packagedata, name, price } = req.body
    let details = JSON.parse(packagedata)

    let sql = helper.InsertStatement('package', 'p', [
      'details',
      'name',
      'price',
      'status',
      'createdby',
      'createddate',
    ])
    let data = [[details, name, price, status, createdby, createddate]]
    let checkStatement = helper.SelectStatement(
      `select * from package where p_name = ?
            and p_price = ?`,
      [name, price]
    )

    Check(checkStatement)
      .then((result) => {
        //console.log(result);
        if (result != 0) {
          return res.json({
            msg: 'exist',
          })
        } else {
          mysql.Insert(sql, data, (err, result) => {
            if (err) {
              console.log(err)
              res.json({ msg: err })
            }

            //console.log(result);

            res.json({ msg: 'success' })
          })
        }
      })
      .catch((error) => {
        console.log(error)
        res.json({ msg: error })
      })
  } catch (error) {
    console.log(err)
    res.json({ msg: err })
  }
})

router.put('/status', (req, res) => {
  try {
    let id = req.body.id
    let status =
      req.body.status == dictionary.GetValue(dictionary.ACT())
        ? dictionary.GetValue(dictionary.INACT())
        : dictionary.GetValue(dictionary.ACT())
    let data = [status, id]

    let updateStatement = helper.UpdateStatement('package', 'p', ['status'], ['id'])

    //console.log(updateStatement, data)

    mysql.UpdateMultiple(updateStatement, data, (err, result) => {
      if (err) console.error('Error: ', err)

      res.json({ msg: 'success' })
    })
  } catch (error) {
    console.log(error)
    res.json({ msg: error })
  }
})

router.put('/edit', (req, res) => {
  try {
    const { name, price, id } = req.body

    //console.log(name, price, id)

    let data = []
    let columns = []
    let arguments = []

    if (name) {
      data.push(name)
      columns.push('name')
    }

    if (price) {
      data.push(price)
      columns.push('price')
    }

    if (id) {
      data.push(id)
      arguments.push('id')
    }

    let updateStatement = helper.UpdateStatement('package', 'p', columns, arguments)

    let checkStatement = helper.SelectStatement(`select * from package where p_name = ?`, [name])

    Check(checkStatement)
      .then((result) => {
        if (result != 0) {
          return res.json({ msg: 'exist' })
        } else {
          mysql.UpdateMultiple(updateStatement, data, (err, result) => {
            if (err) console.error('Error: ', err)

            //console.log(result);

            res.json({
              msg: 'success',
            })
          })
        }
      })
      .catch((error) => {
        console.log(error)
        res.json({ msg: error })
      })
  } catch (error) {
    console.log(error)
    res.json({ msg: error })
  }
})

router.post('/getactive', verifyJWT, (req, res) => {
  try {
    const { status, branch } = req.body;

    let sql = `select * from package where p_status = '${status}'`
    let package = []

    async function ProcessData() {
      let packageResult = DataModeling(await Select(sql), 'p_')
      for (var item of packageResult) {
        const { id, name, price, details } = item

        let components = []

        for (var item of JSON.parse(details)) {
          const { productname, branchid, price, quantity } = item
          let selected_brnch = branch ? branch : branchid

          let select_product = helper.SelectStatement(
            `select * from master_product where mp_description=?`,
            [productname]
          )
          let productResults = await Select(select_product)
          let productResult = DataModeling(productResults, 'mp_')

          const { productid } = productResult[0]

          let check_statement = helper.SelectStatement(
            `select pi_quantity as count from product_inventory where pi_productid=? and pi_branchid=?`,
            [productid, selected_brnch]
          )
          let checkResult = await Select(check_statement)
          const { count } = checkResult[0]

          components.push(count / quantity)

          //console.log('Item:', productname, 'Component Qty: ', quantity, 'Inventory:', count)
        }

        let total_quantity = Math.min(...components)

        package.push({
          id: id,
          name: name,
          price: price,
          quantity: total_quantity <= 0 ? 0 : parseInt(total_quantity),
        })
      }

      res.status(200).json(JsonResponseData(package))
    }

    ProcessData()
  } catch (error) {
    res.json({
      msg: error,
    })
  }
})

//#region FUNCTION
function Check(sql) {
  return new Promise((resolve, reject) => {
    mysql.Selects(sql, (err, result) => {
      if (err) reject(err)

      resolve(result)
    })
  })
}
//#endregion
